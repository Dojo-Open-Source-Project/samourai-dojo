import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { api, refreshAccessToken } from "../api";
import { authenticated, clearTokens, refreshNeeded } from "../auth";
import { Icon } from "../Icon";
import { Masthead } from "../Masthead";
import { queryClient } from "../query";
import {
	BlocksRescanScreen,
	PushTxScreen,
	StatusScreen,
} from "../screens/Monitoring";
import { ApiKeysScreen, PairingScreen } from "../screens/Pairing";
import { AddressScreen, XpubScreen } from "../screens/Tracking";
import { TransactionsScreen } from "../screens/Transactions";
import { WelcomeScreen } from "../screens/Welcome";
import { NoticeProvider, useNotice } from "../ui";

export const Route = createFileRoute("/dmt")({ component: DashboardPage });
const primary = [
	["status", "Dojo status"],
	["pushtx", "PushTx"],
	["pairing", "Pairing"],
] as const;
const tools = [
	["api-keys", "API keys"],
	["xpubs-tools", "XPUBs"],
	["addresses-tools", "Addresses"],
	["txs-tools", "Transactions"],
	["blocks-rescan", "Block rescan"],
	["help-dmt", "Help"],
] as const;
type Tab = (typeof primary | typeof tools)[number][0];

function initialTab(): Tab {
	const stored = sessionStorage.getItem("activeTab")?.replace("#link-", "");
	return [...primary, ...tools].find(([id]) => id === stored)?.[0] ?? "status";
}
function DashboardPage() {
	return (
		<NoticeProvider>
			<Dashboard />
		</NoticeProvider>
	);
}
function Dashboard() {
	const navigate = useNavigate();
	const notice = useNotice();
	const [tab, setTab] = useState<Tab>(initialTab);
	const menu = useRef<HTMLDetailsElement>(null);
	const push = useQuery({
		queryKey: ["push-status"],
		queryFn: ({ signal }) => api.pushStatus(signal),
		refetchInterval: 60_000,
	});
	const pairing = useQuery({
		queryKey: ["pairing"],
		queryFn: ({ signal }) => api.pairing(signal),
	});
	function logout() {
		clearTokens();
		queryClient.clear();
		void navigate({ to: "/" });
	}
	useEffect(() => {
		if (!authenticated()) void navigate({ to: "/" });
	}, [navigate]);
	useEffect(() => {
		const onUnauthorized = () => {
			queryClient.clear();
			void navigate({ to: "/" });
		};
		window.addEventListener("dojo:unauthorized", onUnauthorized);
		return () =>
			window.removeEventListener("dojo:unauthorized", onUnauthorized);
	}, [navigate]);
	useEffect(() => {
		async function refresh() {
			if (!refreshNeeded()) return;
			try {
				await refreshAccessToken();
			} catch {
				/* Authentication failures dispatch dojo:unauthorized. Other failures
				   can be retried by the next request or interval. */
			}
		}
		void refresh();
		const timer = window.setInterval(refresh, 300_000);
		return () => window.clearInterval(timer);
	}, []);
	useEffect(() => {
		function dismiss(event: Event) {
			if (menu.current?.open && !menu.current.contains(event.target as Node)) {
				menu.current.open = false;
			}
		}
		document.addEventListener("pointerdown", dismiss);
		document.addEventListener("focusin", dismiss);
		return () => {
			document.removeEventListener("pointerdown", dismiss);
			document.removeEventListener("focusin", dismiss);
		};
	}, []);
	function closeMenu() {
		if (!menu.current?.open) return;
		menu.current.open = false;
		menu.current.querySelector("summary")?.focus();
	}
	function select(next: Tab) {
		setTab(next);
		sessionStorage.setItem("activeTab", `#link-${next}`);
		closeMenu();
		window.scrollTo(0, 0);
		notice.clear();
	}
	const sync = push.data?.data?.bitcoind;
	const screen = {
		status: <StatusScreen />,
		pushtx: <PushTxScreen />,
		pairing: <PairingScreen />,
		"api-keys": <ApiKeysScreen />,
		"xpubs-tools": <XpubScreen />,
		"addresses-tools": <AddressScreen />,
		"txs-tools": <TransactionsScreen />,
		"blocks-rescan": <BlocksRescanScreen />,
		"help-dmt": <WelcomeScreen />,
	}[tab];
	function destination([id, label]: readonly [Tab, string]) {
		return (
			<button
				key={id}
				type="button"
				id={`link-${id}`}
				aria-current={id === tab ? "page" : undefined}
				onClick={() => select(id)}
			>
				{label}
			</button>
		);
	}
	const connected = !push.isError && sync && sync.blocks >= 0;
	return (
		<>
			<Masthead logout={logout} version={pairing.data?.pairing?.version}>
				<nav aria-label="Maintenance">
					{primary.map(destination)}
					<details
						ref={menu}
						className={tools.some(([id]) => id === tab) ? "current" : ""}
						onKeyDown={(event) => {
							if (event.key === "Escape") closeMenu();
						}}
					>
						<summary>
							Tools <Icon name="down" />
						</summary>
						<div className="menu">
							{tools.map(destination)}
							<a
								href="https://t.me/samourai_dojo"
								target="_blank"
								rel="noreferrer"
							>
								Dojo Telegram
							</a>
							<a
								href="https://t.me/SamouraiWallet"
								target="_blank"
								rel="noreferrer"
							>
								Samourai Telegram
							</a>
						</div>
					</details>
				</nav>
				<div className="network">
					{connected ? (
						<>
							<span className="status-dot" />
							{sync.testnet ? "Testnet" : "Mainnet"}{" "}
							<span className="height">
								#{sync.blocks.toLocaleString("en-US")}
							</span>
						</>
					) : push.isPending ? (
						"Connecting…"
					) : (
						"Node unavailable"
					)}
				</div>
			</Masthead>
			<main className="workspace" key={tab}>
				{screen}
			</main>
		</>
	);
}
