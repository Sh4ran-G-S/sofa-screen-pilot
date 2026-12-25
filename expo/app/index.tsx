import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { type RemoteAction } from "@/lib/remote";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type SavedConnection = { baseUrl: string; token: string };
const CONNECTION_KEY = "sofa-remote.connection.v1";

function makeBaseUrl(address: string) {
  const value = address.trim().replace(/\/+$/, "");
  const url = new URL(/^https?:\/\//i.test(value) ? value : `http://${value}`);
  if (!url.hostname || url.protocol !== "http:" || url.pathname !== "/") throw new Error("Enter the laptop address shown by the helper.");
  const octets = url.hostname.split(".").map(Number);
  const [first, second] = octets;
  const isPrivateIPv4 = octets.length === 4 && octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) &&
    (first === 10 || (first === 192 && second === 168) || (first === 172 && second !== undefined && second >= 16 && second <= 31));
  if (!isPrivateIPv4) throw new Error("Use the private Wi‑Fi address shown by the helper (usually 192.168.x.x, 10.x.x.x, or 172.16–31.x.x).");
  if (url.port && url.port !== "47821") throw new Error("The helper uses port 47821. Use the full address it shows.");
  return `http://${url.hostname}:47821`;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const [address, setAddress] = useState("");
  const [pairCode, setPairCode] = useState("");
  const [connection, setConnection] = useState<SavedConnection | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const raw = await SecureStore.getItemAsync(CONNECTION_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw) as SavedConnection;
        if (typeof saved.baseUrl !== "string" || typeof saved.token !== "string") return;
        const response = await fetch(`${saved.baseUrl}/status`, {
          headers: { Authorization: `Bearer ${saved.token}` },
        });
        if (active && response.ok) setConnection(saved);
        else if (active) await SecureStore.deleteItemAsync(CONNECTION_KEY);
      } catch {
        if (active) await SecureStore.deleteItemAsync(CONNECTION_KEY).catch(() => undefined);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function connectToLaptop() {
    setNotice("");
    let baseUrl: string;
    try {
      baseUrl = makeBaseUrl(address);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Check the laptop address.");
      return;
    }
    if (!/^\d{8}$/.test(pairCode.trim())) {
      setNotice("Enter the 8-digit code shown on the laptop.");
      return;
    }

    setConnecting(true);
    try {
      const response = await fetch(`${baseUrl}/pair`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: pairCode.trim() }),
      });
      const result = (await response.json()) as { token?: string };
      if (!response.ok || !result.token) throw new Error(response.status === 401 ? "That code has expired. Check the laptop helper and try its current code." : "Could not reach the laptop. Check both devices are on the same Wi‑Fi.");
      const next = { baseUrl, token: result.token };
      await SecureStore.setItemAsync(CONNECTION_KEY, JSON.stringify(next));
      setConnection(next);
      setNotice("Laptop connected. The buttons are ready.");
    } catch (error) {
      setNotice(error instanceof Error && error.message !== "Network request failed" ? error.message : "Could not reach the laptop. Check its address and that the helper is running.");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect() {
    const current = connection;
    setConnection(null);
    setPairCode("");
    setNotice("Laptop disconnected.");
    await SecureStore.deleteItemAsync(CONNECTION_KEY).catch(() => undefined);
    if (current) {
      void fetch(`${current.baseUrl}/disconnect`, {
        method: "POST",
        headers: { Authorization: `Bearer ${current.token}` },
      }).catch(() => undefined);
    }
  }

  async function sendAction(action: RemoteAction, label: string) {
    if (!connection) return;
    setNotice("");
    try {
      const response = await fetch(`${connection.baseUrl}/control`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${connection.token}`,
        },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        if (response.status === 401) {
          setConnection(null);
          await SecureStore.deleteItemAsync(CONNECTION_KEY).catch(() => undefined);
          throw new Error("Connection ended. Pair with the laptop again.");
        }
        throw new Error("The laptop could not use that control.");
      }
      setNotice(`${label} sent.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The laptop helper is not responding.");
    }
  }

  function RemoteButton({ action, label, icon, prominent = false }: { action: RemoteAction; label: string; icon: SFSymbol; prominent?: boolean }) {
    const disabled = !connection;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => void sendAction(action, label)}
        className={`min-h-[60px] min-w-[60px] items-center justify-center rounded-full ${prominent ? "bg-primary active:opacity-80" : "bg-secondary active:bg-accent"} disabled:opacity-45`}
      >
        <SymbolView {...symbolProps(icon)} size={22} tintColor={prominent ? colors.primaryForeground : colors.foreground} />
      </Pressable>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingHorizontal: 20, paddingBottom: insets.bottom + 28 }}
      >
        <View className="mb-8 flex-row items-center justify-between">
          <View>
            <Text className="text-xs font-semibold tracking-[2px] text-muted-foreground">SOFA REMOTE</Text>
            <Text variant="title" className="mt-1 text-[30px]">{connection ? "TV remote" : "Pair your laptop"}</Text>
          </View>
          <View className={`h-3 w-3 rounded-full ${connection ? "bg-primary" : "bg-muted-foreground"}`} />
        </View>

        {connection ? (
          <View className="mb-6 flex-row items-center justify-between rounded-card bg-card px-4 py-3">
            <View className="flex-1">
              <Text className="font-semibold">Windows laptop connected</Text>
              <Text className="mt-1 text-sm text-muted-foreground">{connection.baseUrl.replace(/^https?:\/\//, "")}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Disconnect laptop" onPress={() => void disconnect()} className="min-h-[44px] min-w-[64px] items-center justify-center rounded-control active:bg-secondary">
              <Text className="text-sm font-semibold text-primary">End</Text>
            </Pressable>
          </View>
        ) : (
          <View className="mb-8 rounded-card bg-card p-5">
            <Text className="text-sm text-muted-foreground">Same Wi‑Fi · no account needed</Text>
            <Text className="mt-3 text-lg font-semibold">Start the helper on your laptop</Text>
            <Text className="mt-1 text-sm leading-5 text-muted-foreground">It shows an address and an 8-digit code. Enter them here to connect.</Text>
            <View className="mt-5 gap-3">
              <Input
                accessibilityLabel="Laptop address"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                placeholder="Laptop address, e.g. 192.168.1.25:47821"
                value={address}
                onChangeText={setAddress}
                returnKeyType="next"
              />
              <Input
                accessibilityLabel="8-digit pairing code"
                autoCapitalize="none"
                keyboardType="number-pad"
                maxLength={8}
                placeholder="8-digit pairing code"
                value={pairCode}
                onChangeText={setPairCode}
                returnKeyType="done"
              />
              <Button onPress={() => void connectToLaptop()} disabled={connecting} className="min-h-[52px]">
                {connecting ? "Connecting…" : "Connect laptop"}
              </Button>
            </View>
          </View>
        )}

        {connection && (
          <View className="items-center">
            <Text className="mb-4 text-xs font-semibold tracking-[1.5px] text-muted-foreground">NAVIGATION</Text>
            <View className="h-[248px] w-[248px] items-center justify-center rounded-full border border-border bg-card shadow-lg shadow-black/30">
              <View className="gap-2">
                <View className="flex-row justify-center"><RemoteButton action="up" label="Up" icon="arrow.up" /></View>
                <View className="flex-row items-center gap-2">
                  <RemoteButton action="left" label="Left" icon="arrow.left" />
                  <RemoteButton action="select" label="Select" icon="checkmark" prominent />
                  <RemoteButton action="right" label="Right" icon="arrow.right" />
                </View>
                <View className="flex-row justify-center"><RemoteButton action="down" label="Down" icon="arrow.down" /></View>
              </View>
            </View>

            <View className="mt-5 w-full flex-row justify-center gap-3">
              <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={!connection} onPress={() => void sendAction("back", "Back")} className="min-h-[52px] min-w-[120px] flex-row items-center justify-center gap-2 rounded-control bg-secondary active:bg-accent disabled:opacity-45">
                <SymbolView {...symbolProps("arrow.uturn.backward")} size={18} tintColor={colors.foreground} />
                <Text className="font-semibold">Back</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Open Windows Start menu" disabled={!connection} onPress={() => void sendAction("start", "Start menu")} className="min-h-[52px] min-w-[120px] flex-row items-center justify-center gap-2 rounded-control bg-secondary active:bg-accent disabled:opacity-45">
                <SymbolView {...symbolProps("app")} size={18} tintColor={colors.foreground} />
                <Text className="font-semibold">Start</Text>
              </Pressable>
            </View>

            <Text className="mb-3 mt-8 text-xs font-semibold tracking-[1.5px] text-muted-foreground">MEDIA</Text>
            <View className="w-full flex-row justify-center gap-3">
              <RemoteButton action="previous" label="Previous track" icon="backward.end" />
              <RemoteButton action="play_pause" label="Play or pause" icon="play" prominent />
              <RemoteButton action="next" label="Next track" icon="forward.end" />
            </View>

            <Text className="mb-3 mt-8 text-xs font-semibold tracking-[1.5px] text-muted-foreground">VOLUME</Text>
            <View className="w-full flex-row justify-center gap-3">
              <RemoteButton action="volume_down" label="Volume down" icon="minus" />
              <RemoteButton action="mute" label="Mute or unmute" icon="speaker.slash" />
              <RemoteButton action="volume_up" label="Volume up" icon="plus" />
            </View>
          </View>
        )}

        {!!notice && (
          <View accessibilityLiveRegion="polite" className="mt-4 rounded-control bg-secondary px-4 py-3">
            <Text className="text-sm text-secondary-foreground">{notice}</Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
