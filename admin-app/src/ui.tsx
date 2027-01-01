import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import QRCode from "react-qr-code";
import type { Explorer, TxSummary, Utxo } from "./api";
import { Icon } from "./Icon";

export function errorMessage(error: unknown) {
	return error instanceof Error ? error.message : String(error);
}

type Notice = { kind: "message" | "error" | "info"; text: string } | null;
const NoticeContext = createContext<{
	notice: Notice;
	show: (kind: NonNullable<Notice>["kind"], text: string) => void;
	clear: () => void;
} | null>(null);
export function NoticeProvider({ children }: { children: ReactNode }) {
	const [notice, setNotice] = useState<Notice>(null);
	const show = useCallback(
		(kind: NonNullable<Notice>["kind"], text: string) =>
			setNotice({ kind, text }),
		[],
	);
	const clear = useCallback(() => setNotice(null), []);
	return (
		<NoticeContext.Provider
			value={{
				notice,
				show,
				clear,
			}}
		>
			{children}
			{notice && (
				<div
					className={`notice ${notice.kind}`}
					role={notice.kind === "error" ? "alert" : "status"}
				>
					{notice.text}
					<button
						className="icon-btn"
						type="button"
						aria-label="Dismiss"
						onClick={clear}
					>
						<Icon name="close" />
					</button>
				</div>
			)}
		</NoticeContext.Provider>
	);
}
export function useNotice() {
	const value = useContext(NoticeContext);
	if (!value) throw new Error("NoticeProvider is missing");
	return value;
}
export function Section({
	id,
	title,
	children,
}: {
	id?: string;
	title: string;
	children: ReactNode;
}) {
	return (
		<section id={id} className="box">
			<h2 className="box-header">{title}</h2>
			{children}
		</section>
	);
}
export function Rows({ rows }: { rows: [string, ReactNode][] }) {
	return (
		<table>
			<tbody>
				{rows.map(([label, value]) => (
					<tr key={label}>
						<th scope="row" className="table-label">
							{label}
						</th>
						<td className="table-value">{value ?? "—"}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
export function Qr({
	value,
	children,
}: {
	value: string;
	children?: ReactNode;
}) {
	return (
		<div className="qr-image">
			<QRCode value={value} size={256} level="M" />
			{children && <div className="qr-logo">{children}</div>}
		</div>
	);
}

export function SearchForm({
	id,
	label,
	action,
	onSearch,
}: {
	id: string;
	label: string;
	action: string;
	onSearch: (value: string) => void;
}) {
	const input = useRef<HTMLInputElement>(null);
	useEffect(() => {
		input.current?.focus();
	}, []);
	const { clear } = useNotice();
	return (
		<form
			className="box fields"
			onSubmit={(event) => {
				event.preventDefault();
				const value = input.current?.value.trim();
				if (!value) return;
				clear();
				onSearch(value);
			}}
		>
			<label htmlFor={id}>
				{label}
				<input
					id={id}
					ref={input}
					type="text"
					required
					autoComplete="off"
					spellCheck={false}
					autoCapitalize="none"
				/>
			</label>
			<button className="btn btn-primary" type="submit">
				{action}
			</button>
		</form>
	);
}

export function period(value?: number) {
	if (value == null) return "—";
	const whole = Math.floor(value);
	const parts = [
		Math.floor(whole / 3600) % 24,
		Math.floor(whole / 60) % 60,
		whole % 60,
	].map((v) => String(v).padStart(2, "0"));
	const days = Math.floor(whole / 86400);
	return (days ? `${days}d ` : "") + parts.join(":");
}
export function date(ts?: number) {
	return ts == null ? "—" : new Date(ts * 1000).toLocaleString();
}
export function btc(sats?: number | string) {
	if (sats == null) return "—";
	const amount = (Number(sats) / 100_000_000).toLocaleString("en-US", {
		maximumFractionDigits: 8,
	});
	return `${amount} BTC`;
}
export function explorerUrl(txid: string, explorer?: Explorer) {
	if (!explorer?.url) return undefined;
	const suffix =
		explorer.type === "explorer.oxt"
			? "transaction"
			: explorer.type === "explorer.btc_rpc_explorer"
				? "tx"
				: undefined;
	return suffix
		? `${explorer.url.replace(/\/$/, "")}/${suffix}/${encodeURIComponent(txid)}`
		: undefined;
}
export function History({
	id,
	txs,
	utxos,
	explorer,
}: {
	id?: string;
	txs?: TxSummary[];
	utxos?: Utxo[];
	explorer?: Explorer;
}) {
	function reference(hash: string, index?: number) {
		const href = explorerUrl(hash, explorer);
		const text = index == null ? hash : `${hash}:${index}`;
		return (
			<code>
				{href ? (
					<a href={href} target="_blank" rel="noreferrer">
						{text}
					</a>
				) : (
					text
				)}
			</code>
		);
	}
	return (
		<div id={id} className="columns">
			<Section id="box-txs" title="Recent transactions">
				{txs?.length === 0 && <p>No transactions yet.</p>}
				{txs?.map((tx) => (
					<div key={tx.hash} className="record">
						{reference(tx.hash)}
						<Rows
							rows={[
								[
									"Amount",
									<span
										key="amount"
										className={
											Number(tx.result) < 0 ? "amount-sent" : "amount-received"
										}
									>
										{Number(tx.result) >= 0 ? "+" : ""}
										{btc(tx.result)}
									</span>,
								],
								["Block height", tx.block_height],
								["Date", date(tx.time)],
							]}
						/>
					</div>
				))}
			</Section>
			<Section id="box-utxos" title="Unspent outputs">
				{utxos?.length === 0 && <p>No unspent outputs.</p>}
				{utxos?.map((utxo) => (
					<div key={`${utxo.tx_hash}:${utxo.tx_output_n}`} className="record">
						{reference(utxo.tx_hash, utxo.tx_output_n)}
						<Rows
							rows={[
								["Amount", btc(utxo.value)],
								["Address", <code key="address">{utxo.addr}</code>],
								["Confirmations", utxo.confirmations],
							]}
						/>
					</div>
				))}
			</Section>
		</div>
	);
}
