# Set up sync between your phone and computer (Cloudflare, free)

This connects the hub's **🔄 Sync** button to a tiny free server of your own.
Once it's on, your to-dos, Inbox ideas, projects and pins are the same on every device.

- **Time:** about 15 minutes, on the computer.
- **Cost:** free. Cloudflare's free plan is plenty for one person. No card is needed for Workers.
- **Nothing changes until you finish.** The hub stays at the same address on GitHub Pages and keeps
  working exactly as now. If you stop halfway, nothing breaks.

> Cloudflare sometimes renames buttons. If a name below doesn't match exactly, look for the closest one.

## Before you start: make a backup
In the hub, open the menu, tap **💾 Backup & restore**, then **Back up everything**. Do this on the computer
*and* the phone. It's just in case.

## 1. Make a free Cloudflare account
Go to **dash.cloudflare.com** and sign up with your email. You don't need to add a website or domain.

## 2. Make the storage box (KV)
1. In the left menu, open **Storage & Databases → Workers KV** (it may just say **KV**).
2. Tap **Create** (or **Create namespace**).
3. Name it `harrys-house-sync` and save.

## 3. Make the Worker (the tiny server)
1. In the left menu, open **Workers & Pages** (it may be under **Compute**).
2. Tap **Create**, then **Create Worker** (pick the plain **Hello World** one if asked).
3. Name it `harrys-house-sync`, then tap **Deploy**.
4. Tap **Edit code**. Delete everything in the editor.
5. Open [`cloudflare/worker.js`](../cloudflare/worker.js) in this repo, tap **Raw**, copy all of it, and paste it in.
6. Tap **Deploy** again.

## 4. Connect the storage box to the Worker
1. Go back to your Worker and open **Settings → Bindings** (it may be under **Settings → Variables**).
2. Tap **Add**, choose **KV namespace**.
3. **Variable name:** `HUB_KV` (exactly like that, in capitals).
4. **KV namespace:** pick `harrys-house-sync`. Save / deploy.

## 5. Make your sync code and add it as a secret
1. In the hub on the computer, open the menu and tap **🔄 Sync**.
2. Tap **Make a new sync code**. It's copied for you (or copy it yourself).
3. Back in Cloudflare, in your Worker open **Settings → Variables and Secrets**. Tap **Add**.
4. **Type:** Secret. **Name:** `SYNC_KEY`. **Value:** paste the code. Save / deploy.

The sync code works like a password for your lists. Keep it in your password manager (or Google Keep, at least).
**Never put it in the GitHub repo, a commit or a message to anyone.**

## 6. Copy your Worker's address
On your Worker's page, find its address. It looks like
`https://harrys-house-sync.yourname.workers.dev`. Copy it.

To check it's working, open that address in a browser. You should see `{"ok":true,"app":"harrys-house-sync"}`.

## 7. Connect the computer first
1. In the hub's **🔄 Sync** box, paste the address into **Worker address**.
2. Your new code should still be in **Sync code**. If not, paste it.
3. Tap **Connect**. You should see **Synced just now**, and a small blue dot by Sync in the menu.

## 8. Then connect the phone
1. Open the hub on the phone, menu, **🔄 Sync**.
2. Paste the same address and the **same** sync code (don't make a new one). Tap **Connect**.
3. Anything only on the phone is added. Anything on both keeps the computer's newer copy.

## How to check it works
Add a to-do on the phone. Within about a minute (open the hub on the computer, or tap **Sync now**)
it shows on the computer too. Ticking, deleting and reordering sync the same way.

## Good to know
- **It syncs** while the hub is open: when it opens, when you come back to it, a few seconds after a change,
  and every couple of minutes. With no signal it waits and catches up later.
- **If both devices change the same thing,** the newest change wins.
- **What syncs:** to-dos, Inbox, projects and pins. Settings like the Vault tab you last had open stay per device.
- **Free limits:** about 1,000 saves and 100,000 reads a day. Normal use is far below that.
- **Changes can take up to a minute** to reach the other device. That's how Cloudflare's storage works.
- **To stop syncing a device:** 🔄 Sync, then **Disconnect this device**. Everything already on it stays.
- **If you lose the code:** make a new one in the hub, replace `SYNC_KEY` in Cloudflare, then reconnect each device.
- **"The sync code doesn't match":** the code in the hub isn't the same as `SYNC_KEY` in Cloudflare.
- **"Couldn't reach the sync server":** check the address (it must start with `https://`) or your signal.
- **Is the hub itself private now?** No. The hub page is still public, just as it is today. Your lists are
  only on your devices and in your Worker, and only someone with your sync code can read them. Making the
  hub page itself sit behind an email login (Cloudflare Access) is a separate, later idea in Hub upgrades.
