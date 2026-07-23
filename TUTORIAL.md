# HashDude Tutorial — Send to 3 Wallets from One Master Wallet

> **Video script + integration guide** for [hashdude.xyz](https://hashdude.xyz)

---

## What is HashDude? (30 sec intro)

HashDude is a **private transaction relay** for **Robinhood Chain** (chain ID `4663`).

Instead of broadcasting your transactions publicly — where bots can see and front-run them — you send them through HashDude. All transactions in a bundle land **in the same block**, atomically.

- No signup, no API key
- Works like Flashbots (`eth_sendBundle`) or via a simple REST API
- Your private key stays on your machine — you sign locally

**Links:**
- Website: https://hashdude.xyz
- Docs: https://hashdude.xyz/docs
- Config: https://hashdude.xyz/v1/config

---

## What We'll Build (goal)

A simple script that:

1. Uses **one master wallet**
2. Sends ETH to **3 different wallets**
3. Submits all 3 sends + a builder tip as **one protected bundle**

All three transfers happen in the **same block**.

---

## Prerequisites

| Item | Details |
|------|---------|
| Node.js | v18 or newer |
| Master wallet | Funded with ETH on Robinhood Chain |
| 3 recipient addresses | Any valid Robinhood Chain addresses |
| RPC | `https://rpc.mainnet.chain.robinhood.com` |

**Minimum cost:** 3 × send amount + builder tip (min **0.0001 ETH**) + gas

---

## Quick Start (5 steps)

### 1. Clone / download this folder

```bash
cd HashDude
npm install
```

### 2. Copy the env file

```bash
cp .env.example .env
```

### 3. Edit `.env`

```env
MASTER_PRIVATE_KEY=0xYOUR_KEY_HERE

WALLET_1=0xRecipientAddressOne...
WALLET_1_AMOUNT=0.001

WALLET_2=0xRecipientAddressTwo...
WALLET_2_AMOUNT=0.002

WALLET_3=0xRecipientAddressThree...
WALLET_3_AMOUNT=0.003
```

> **Never share or commit your `.env` file.**

### 4. Run the script

```bash
npm run send
```

### 5. Check the explorer

Open https://robinhoodchain.blockscout.com and search your master wallet address. You should see 3 outgoing transfers in the same block.

---

## How It Works (explain in video)

```
┌─────────────┐     build      ┌──────────────┐
│ Your Script │ ──────────────▶│  HashDude    │
│  (local)    │                │/v1/bundle/build│
└─────────────┘                └──────────────┘
       │                              │
       │  returns unsigned txs        │  adds builder tip automatically
       │  (tip + 3 sends)             │
       ▼                              │
┌─────────────┐                       │
│ Sign locally│  your key never       │
│  with ethers│  leaves your PC       │
└─────────────┘                       │
       │                              │
       │  signed raw txs              │
       ▼                              ▼
┌─────────────┐     submit     ┌──────────────┐
│ Your Script │ ──────────────▶│  HashDude    │
└─────────────┘                │ /v1/tx/submit│
                               └──────────────┘
                                      │
                                      ▼
                               Robinhood Chain
                               (same block, private)
```

### Step-by-step

| Step | What happens |
|------|--------------|
| **Build** | `POST /v1/bundle/build` — HashDude creates 4 txs: 1 tip + 3 sends |
| **Sign** | You sign all 4 txs with your master wallet private key |
| **Submit** | `POST /v1/tx/submit` — HashDude relays them privately to the sequencer |
| **Land** | All txs appear in one block — no public mempool exposure |

---

## The Script (walkthrough for video)

Open `send-to-three.js`. Here is the core flow:

```javascript
// 1. Build bundle (tip + 3 sends)
const built = await hashdudeBuild(from, [
  { to: WALLET_1, value: valueWei },
  { to: WALLET_2, value: valueWei },
  { to: WALLET_3, value: valueWei },
]);

// 2. Sign each unsigned tx locally
for (const tx of built.unsigned.txs) {
  signed.push(await wallet.signTransaction(tx));
}

// 3. Submit signed bundle
const result = await hashdudeSubmit(signed);
```

That's it — ~80 lines total.

---

## API Reference (copy-paste for viewers)

### Endpoints

| URL | Purpose |
|-----|---------|
| `https://hashdude.xyz/v1/config` | Chain info, tip rules |
| `https://hashdude.xyz/v1/tx/build` | Build tx + auto tip |
| `https://hashdude.xyz/v1/tx/submit` | Submit signed bundle |
| `https://hashdude.xyz/relay` | Flashbots `eth_sendBundle` |

### Build request

```bash
curl -X POST https://hashdude.xyz/v1/bundle/build \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "multi",
    "from": "0xYourMasterWallet",
    "transactions": [
      { "to": "0xWallet1", "value": "1000000000000000" },
      { "to": "0xWallet2", "value": "1000000000000000" },
      { "to": "0xWallet3", "value": "1000000000000000" }
    ]
  }'
```

### Submit request

```bash
curl -X POST https://hashdude.xyz/v1/tx/submit \
  -H "Content-Type: application/json" \
  -d '{
    "rawTransactions": [
      "0xSignedTipTx...",
      "0xSignedSend1...",
      "0xSignedSend2...",
      "0xSignedSend3..."
    ]
  }'
```

---

## Rules to Mention in Video

- **Tip required** — min `0.0001 ETH` to builder (`0x3264ac3a2d6FfdA464d0a504CAdCB4B6a71b5444`); auto-added on build
- **Max 10 txs per bundle** — 1 tip + up to 9 user txs
- **Same block** — all txs must land together or the bundle is rejected
- **No API key** — open relay, just sign and submit

---

## Troubleshooting

| Error | Fix |
|-------|-----|
| `Missing MASTER_PRIVATE_KEY` | Fill in `.env` |
| `bad address checksum` | Use checksummed addresses (ethers handles this) |
| `402 TIP_REQUIRED` | Tip below minimum — use `/tx/build` so tip is auto-added |
| `409 BUNDLE_INCLUSION_FAILED` | Txs split across blocks — retry (network timing) |
| Insufficient funds | Master wallet needs: 3×amount + tip + gas |

---

## Video Outline (suggested ~8 min)

| Time | Section |
|------|---------|
| 0:00 | Intro — what is HashDude, why use it |
| 0:45 | Show hashdude.xyz docs page |
| 1:30 | Download tutorial, `npm install` |
| 2:30 | Configure `.env` (blur private key on screen) |
| 3:30 | Walk through `send-to-three.js` |
| 5:00 | Run `npm run send`, show terminal output |
| 6:00 | Verify on Blockscout — 3 txs, same block |
| 7:00 | Recap: build → sign → submit |
| 7:30 | Link to docs, mention Flashbots relay for advanced users |

---

## Next Steps (optional mention at end)

- **Flashbots bots:** point relay to `https://hashdude.xyz/relay`
- **Multi-signer:** up to 9 different wallets can each sign their own tx in one bundle
- **Swaps:** use `POST /v1/bundle/build` for approve + swap bundles

Full docs: **https://hashdude.xyz/docs**
