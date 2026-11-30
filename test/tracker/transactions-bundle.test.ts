import { Address } from "@dojo-tools/rust-bitcoin-wasm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Transaction } from "../../lib/bitcoin/engine.js";
import db from "../../lib/db/mysql-db-wrapper.js";
import TransactionsBundle from "../../tracker/transactions-bundle.js";
import { TransactionsCache } from "../../tracker/transactions-cache.js";
import fixtures from "../fixtures/bitcoin.json" with { type: "json" };

vi.mock("../../lib/db/mysql-db-wrapper.js", () => ({
	default: {
		getUngroupedHDAccountsByAddresses: vi.fn(async () => []),
		getOutputSpends: vi.fn(async () => []),
	},
}));

afterEach(() => {
	TransactionsCache.clear();
	vi.restoreAllMocks();
	vi.clearAllMocks();
});

describe("Deferred tracker output addresses", () => {
	it.each([false, true])(
		"skips address extraction for a cached transaction (of interest=%s)",
		async (ofInterest) => {
			const convert = vi.spyOn(Address, "from_script");
			const tx = Transaction.fromHex(fixtures.transactions[1].raw);
			TransactionsCache.set(tx.getId(), ofInterest);
			const bundle = new TransactionsBundle([tx]);
			const expected = ofInterest ? bundle.toArray() : [];
			expect(await bundle.prefilterByOutputs()).toEqual(expected);
			expect(await bundle.prefilterByInputs()).toEqual(expected);
			expect(convert).not.toHaveBeenCalled();
			expect(
				db.getUngroupedHDAccountsByAddresses,
			).toHaveBeenCalledExactlyOnceWith([]);
		},
	);

	it("extracts uncached addresses once and reuses them on subsequent prefilters", async () => {
		const convert = vi.spyOn(Address, "from_script");
		const bundle = new TransactionsBundle([
			Transaction.fromHex(fixtures.transactions[1].raw),
		]);
		const addresses = fixtures.transactions[1].outs
			.map((output) => output.address)
			.filter(Boolean);
		expect(convert).not.toHaveBeenCalled();
		await bundle.prefilterByOutputs();
		expect(db.getUngroupedHDAccountsByAddresses).toHaveBeenCalledWith(
			addresses,
		);
		expect(convert).toHaveBeenCalledTimes(addresses.length);
		await bundle.prefilterByOutputs();
		expect(convert).toHaveBeenCalledTimes(addresses.length);
	});
});
