import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { Icon } from "../Icon";
import { date, errorMessage, period, Rows, Section, useNotice } from "../ui";

const states = {
	ok: "Connected",
	ko: "Disconnected",
	desynchronized: "Out of sync",
	idle: "Checking…",
};
function indicator(
	query: { isPending: boolean; isError: boolean },
	available = true,
	behind = false,
) {
	const state = query.isPending
		? "idle"
		: query.isError || !available
			? "ko"
			: behind
				? "desynchronized"
				: "ok";
	return (
		<span key="status" className={`indicator ${state}`}>
			<span className="status-dot" />
			{states[state]}
		</span>
	);
}

function headline(
	label: string,
	value: string | number | undefined,
	icon: "blocks" | "time" | "peers" | "fee",
) {
	return (
		<div className="headline-cell">
			<div className="headline-label">
				{label}
				<Icon name={icon} />
			</div>
			<div className="headline-value">{value ?? "—"}</div>
		</div>
	);
}
function MonitorTitle({
	title,
	busy,
	refresh,
}: {
	title: string;
	busy: boolean;
	refresh: () => void;
}) {
	return (
		<div className="page-heading">
			<h1>{title}</h1>
			<button
				className="btn btn-primary refresh"
				type="button"
				onClick={refresh}
				disabled={busy}
			>
				<Icon name="refresh" /> Refresh
			</button>
		</div>
	);
}
export function StatusScreen() {
	const status = useQuery({
		queryKey: ["status"],
		queryFn: ({ signal }) => api.status(signal),
		refetchInterval: 60_000,
	});
	const push = useQuery({
		queryKey: ["push-status"],
		queryFn: ({ signal }) => api.pushStatus(signal),
		refetchInterval: 60_000,
	});
	const data = status.data;
	const node = push.data?.data?.bitcoind;
	const bitcoind = node && node.blocks >= 0 ? node : undefined;
	const dbHeight = data?.blocks ?? 0;
	const indexerHeight = data?.indexer?.maxHeight ?? 0;
	const nodeHeight = bitcoind?.blocks ?? 0;
	const peers = bitcoind && bitcoind.conn >= 0 ? bitcoind.conn : undefined;
	const behindDb = Boolean(
		(bitcoind && nodeHeight > dbHeight) ||
			(bitcoind && nodeHeight < indexerHeight),
	);
	const behindIndexer = Boolean(bitcoind && nodeHeight > indexerHeight);
	const relayFee = bitcoind
		? `${(Number(bitcoind.relayfee) * 100_000).toFixed(2)} sats/vB`
		: "—";
	return (
		<div id="status">
			<MonitorTitle
				title="Dojo status"
				busy={push.isFetching || status.isFetching}
				refresh={() => {
					void push.refetch();
					void status.refetch();
				}}
			/>
			{status.isError && (
				<div role="alert" className="msg-error">
					{errorMessage(status.error)}
				</div>
			)}
			{push.isError && (
				<div role="alert" className="msg-error">
					{errorMessage(push.error)}
				</div>
			)}
			<div className="headline-strip">
				{headline(
					"Block height",
					bitcoind?.blocks.toLocaleString("en-US"),
					"blocks",
				)}
				{headline("Uptime", period(push.data?.data?.uptime), "time")}
				{headline("Peers", peers, "peers")}
				{headline("Relay fee", relayFee, "fee")}
			</div>
			<div className="columns">
				<div id="left-column" className="stack">
					<Section title="Full node">
						<Rows
							rows={[
								[
									"Status",
									indicator(
										push,
										Boolean(bitcoind),
										indexerHeight > nodeHeight,
									),
								],
								["Uptime", period(push.data?.data?.uptime)],
								["Latest block", bitcoind?.blocks],
								["Bitcoind version", bitcoind?.version],
								[
									"Network",
									bitcoind
										? bitcoind.testnet
											? "testnet"
											: "mainnet"
										: undefined,
								],
								["Connected nodes", peers],
								["Network relay fee", relayFee],
							]}
						/>
					</Section>
					<Section title="Indexer">
						<Rows
							rows={[
								[
									"Status",
									indicator(
										status,
										data?.indexer?.maxHeight != null,
										behindIndexer,
									),
								],
								["Latest block", data?.indexer?.maxHeight],
								["Indexer type", data?.indexer?.type?.replaceAll("_", " ")],
								["URL", data?.indexer?.url],
							]}
						/>
					</Section>
				</div>
				<div id="right-column" className="stack">
					<Section title="Tracker">
						<Rows
							rows={[
								["Status", indicator(status, data?.blocks != null, behindDb)],
								["Uptime", data?.uptime],
								["Latest block", data?.blocks],
							]}
						/>
					</Section>
					<Section title="Dojo DB">
						<Rows
							rows={[
								["Status", indicator(status, data?.blocks != null, behindDb)],
								["Latest block", data?.blocks],
							]}
						/>
					</Section>
					<Section title="Web services">
						<Rows
							rows={[
								["Dojo API", indicator(status)],
								["PushTx API", indicator(push)],
								["WebSocket clients", data?.ws?.clients],
							]}
						/>
					</Section>
				</div>
			</div>
		</div>
	);
}
export function PushTxScreen() {
	const push = useQuery({
		queryKey: ["push-status"],
		queryFn: ({ signal }) => api.pushStatus(signal),
		refetchInterval: 60_000,
	});
	const schedule = useQuery({
		queryKey: ["schedule"],
		queryFn: ({ signal }) => api.schedule(signal),
		refetchInterval: 60_000,
	});
	const txs = schedule.data?.data?.txs ?? [];
	return (
		<div id="pushtx-status">
			<MonitorTitle
				title="PushTx status"
				busy={push.isFetching || schedule.isFetching}
				refresh={() => {
					void push.refetch();
					void schedule.refetch();
				}}
			/>
			{push.isError && (
				<div role="alert" className="msg-error">
					{errorMessage(push.error)}
				</div>
			)}
			{schedule.isError && (
				<div role="alert" className="msg-error">
					{errorMessage(schedule.error)}
				</div>
			)}
			<div className="headline-strip">
				{headline("Uptime", period(push.data?.data?.uptime), "time")}
				{headline("Transactions pushed", push.data?.data?.push.count, "blocks")}
				{headline(
					"Total amount",
					push.data?.data ? `${push.data.data.push.amount} BTC` : undefined,
					"fee",
				)}
			</div>
			<Section
				title={
					schedule.data
						? `Scheduled transactions (${txs.length})`
						: "Scheduled transactions"
				}
				id="txs-scheduled"
			>
				{schedule.isPending && <p>Loading schedule…</p>}
				{schedule.isSuccess && !txs.length && <p>No transactions scheduled.</p>}
				{txs.map((tx) => (
					<div key={tx.schID} className="record">
						<Rows
							rows={[
								["Transaction ID", <code key="id">{tx.schTxid}</code>],
								["Schedule ID", tx.schID],
								["Scheduled for block", tx.schTrigger],
								["Created on", date(tx.schCreated)],
								[
									"Parent TXID",
									tx.schParentTxid && (
										<code key="parent">{tx.schParentTxid}</code>
									),
								],
							]}
						/>
					</div>
				))}
			</Section>
		</div>
	);
}
export function BlocksRescanScreen() {
	const firstInput = useRef<HTMLInputElement>(null);
	useEffect(() => {
		firstInput.current?.focus();
	}, []);
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const notice = useNotice();
	const rescan = useMutation({
		mutationFn: ({ first, last }: { first: number; last: number }) =>
			api.blocksRescan(first, last),
		onSuccess: (result) => {
			notice.show(
				"info",
				`Rescanned blocks ${result.fromHeight} through ${result.toHeight}.`,
			);
			setFrom("");
			setTo("");
		},
		onError: (error) => notice.show("error", errorMessage(error)),
	});
	function submit(event: FormEvent) {
		event.preventDefault();
		const first = Number.parseInt(from, 10);
		const last = to ? Number.parseInt(to, 10) : first;
		if (!Number.isFinite(first) || !Number.isFinite(last)) {
			notice.show("error", "Enter valid block heights");
			return;
		}
		notice.show("message", "Processing...");
		rescan.mutate({ first, last });
	}
	return (
		<div id="blocks-rescan">
			<h1>Block rescan</h1>
			<p className="box-context">
				Rescan a small range of blocks. Leave the end height blank for a single
				block.
			</p>
			<form className="box fields" onSubmit={submit}>
				<label htmlFor="rescan-from-height">
					Start height
					<input
						id="rescan-from-height"
						ref={firstInput}
						inputMode="numeric"
						pattern="[0-9]+"
						required
						value={from}
						onChange={(e) => setFrom(e.target.value)}
					/>
				</label>
				<label htmlFor="rescan-to-height">
					End height (optional)
					<input
						id="rescan-to-height"
						inputMode="numeric"
						pattern="[0-9]+"
						value={to}
						onChange={(e) => setTo(e.target.value)}
					/>
				</label>
				<button
					className="btn btn-primary"
					type="submit"
					disabled={rescan.isPending}
				>
					{rescan.isPending ? "Rescanning…" : "Rescan blocks"}
				</button>
			</form>
		</div>
	);
}
