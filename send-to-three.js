/**
 * HashDude Tutorial Script
 * Send ETH from ONE master wallet to THREE wallets in a single protected bundle.
 *
 * Docs: https://hashdude.xyz/docs
 * Chain: Robinhood Chain (4663)
 */

import "dotenv/config";
import { Wallet, JsonRpcProvider, parseEther } from "ethers";

const API = process.env.HASHDUDE_API ?? "https://hashdude.xyz/v1";
const RPC = process.env.RPC_URL ?? "https://rpc.mainnet.chain.robinhood.com";

const RECIPIENTS = [
  { to: process.env.WALLET_1, amount: process.env.WALLET_1_AMOUNT },
  { to: process.env.WALLET_2, amount: process.env.WALLET_2_AMOUNT },
  { to: process.env.WALLET_3, amount: process.env.WALLET_3_AMOUNT },
];

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env`);
  return value;
}

function toWei(eth) {
  return parseEther(eth).toString();
}

/** API may return value in ETH (e.g. "0.0001"); ethers needs wei. */
function normalizeUnsignedTx(tx) {
  const normalized = { ...tx };
  if (normalized.value != null) {
    const v = String(normalized.value);
    normalized.value = v.includes(".") ? parseEther(v) : BigInt(v);
  }
  return normalized;
}

async function hashdudeBuild(from, transactions) {
  const res = await fetch(`${API}/bundle/build`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "multi",
      from,
      transactions: transactions.map(({ to, value }) => ({ to, value })),
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? JSON.stringify(data));
  return data;
}

async function hashdudeSubmit(rawTransactions) {
  const res = await fetch(`${API}/tx/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rawTransactions }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? JSON.stringify(data));
  return data;
}

async function main() {
  console.log("HashDude — send to 3 wallets\n");

  const privateKey = requireEnv("MASTER_PRIVATE_KEY");
  for (let i = 1; i <= 3; i++) {
    requireEnv(`WALLET_${i}`);
    requireEnv(`WALLET_${i}_AMOUNT`);
  }

  const provider = new JsonRpcProvider(RPC);
  const wallet = new Wallet(privateKey, provider);
  const from = await wallet.getAddress();
  const balance = await provider.getBalance(from);

  const sends = RECIPIENTS.map(({ to, amount }) => ({
    to,
    value: toWei(amount),
    amountEth: amount,
  }));

  console.log(`Master wallet: ${from}`);
  console.log(`Balance:       ${(Number(balance) / 1e18).toFixed(6)} ETH\n`);
  sends.forEach(({ to, amountEth }, i) =>
    console.log(`  ${i + 1}. ${to}  →  ${amountEth} ETH`)
  );
  console.log();

  // Step 1: Ask HashDude to build the bundle (tip tx + your 3 sends)
  console.log("Step 1/3 — Building bundle via HashDude API...");
  const built = await hashdudeBuild(
    from,
    sends.map(({ to, value }) => ({ to, value }))
  );

  const unsignedTxs = built.unsigned?.txs ?? built.txs ?? built.unsignedTxs;
  if (!unsignedTxs?.length) {
    throw new Error("Unexpected build response: " + JSON.stringify(built, null, 2));
  }

  console.log(`  Built ${unsignedTxs.length} transactions (tip + ${RECIPIENTS.length} sends)\n`);

  // Step 2: Sign every tx locally — tip first, then your sends
  console.log("Step 2/3 — Signing locally (your key never leaves your machine)...");
  const signed = [];
  for (let i = 0; i < unsignedTxs.length; i++) {
    const raw = await wallet.signTransaction(normalizeUnsignedTx(unsignedTxs[i]));
    signed.push(raw);
    const label = i === 0 ? "tip" : `send #${i}`;
    console.log(`  Signed ${label}`);
  }
  console.log();

  // Step 3: Submit the signed bundle — all land in the same block
  console.log("Step 3/3 — Submitting bundle to HashDude relay...");
  const result = await hashdudeSubmit(signed);

  console.log("\nDone! Bundle submitted.\n");
  console.log(JSON.stringify(result, null, 2));
  console.log("\nAll 3 transfers should land in the same block (MEV-protected).");
  console.log("Explorer: https://robinhoodchain.blockscout.com");
}

main().catch((err) => {
  console.error("\nError:", err.message);
  process.exit(1);
});
