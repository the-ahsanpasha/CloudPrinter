# 🖨️ Printer Bridge Server by Circular Byte Private Limited

> Local server that connects your web application to network printers

---

## 📋 Quick Setup (3 minutes)

### 1️⃣ Install Node.js
Download from: https://nodejs.org (Get the LTS version)

### 2️⃣ Install Dependencies
```bash
npm install
```

### 3️⃣ Start Server
```bash
npm start
```

That's it! ✅

---

## 🎯 What You Should See

```
╔════════════════════════════════════════╗
║   🖨️  PRINTER BRIDGE SERVER STARTED   ║
╚════════════════════════════════════════╝

✅ Server running on: http://localhost:3804
✅ Health check: http://localhost:3804/health
```

---

## ✅ Verify It's Working

**Open browser and visit:**
```
http://localhost:3804/health
```

**You should see:**
```json
{
  "status": "ok",
  "message": "Printer server is running"
}
```

---

## 🖨️ Configure Your Printer

### Star TSP100 Setup

1. Print network configuration (hold FEED button while turning on)
2. Note the IP address (e.g., `10.25.1.86`)
3. In your web app settings:
   - Printer Type: **Star TSP**
   - IP: `10.25.1.86`
   - Port: `80`

4. Click "Print Test Ticket"

### Epson TM Series Setup

1. Print network configuration (hold FEED button while turning on)
2. Note the IP address
3. In your web app settings:
   - Printer Type: **Epson**
   - IP: Your printer IP
   - Port: `8008`

4. Click "Print Test Ticket"

---

## 🔧 Troubleshooting

### Printer doesn't print?

**Check these:**
1. ✅ Server is running (see message above)
2. ✅ Printer IP is correct (print config page)
3. ✅ Same WiFi network (printer and computer)
4. ✅ Printer shows "Online" status

**Test in browser:**
- Star TSP: `http://YOUR_PRINTER_IP/StarWebPRNT`
- Epson: `http://YOUR_PRINTER_IP:8008`

### "Cannot connect to server" error?

Make sure the server is running! Open terminal and run:
```bash
npm start
```

### Port already in use?

Another process is using port 3804. Either:
- Stop the other process, or
- Edit `server.js` and change the PORT number

---

## 📱 For Mobile/Tablet Devices

The server runs on **your computer**. Mobile devices access it through your local network.

**To use from mobile:**
1. Find your computer's IP address
   - Windows: `ipconfig` in cmd
   - Mac/Linux: `ifconfig` or `ip addr`
   
2. Update your app to use: `http://YOUR_COMPUTER_IP:3804`

**Example:**
If your computer IP is `192.168.1.100`, use:
```
http://192.168.1.100:3804
```

---

## 🚀 Running on Startup (Optional)

### Windows
1. Create `start.bat`:
   ```batch
   @echo off
   cd %~dp0
   npm start
   pause
   ```
2. Put in Startup folder (`Win + R` → `shell:startup`)

### Mac
1. Create `start.sh`:
   ```bash
   #!/bin/bash
   cd "$(dirname "$0")"
   npm start
   ```
2. Make executable: `chmod +x start.sh`
3. Add to Login Items in System Preferences

---

## 📊 Server Features

- ✅ Supports Epson TM series
- ✅ Supports Star TSP100/650/700
- ✅ Supports Sunmi devices
- ✅ Auto-detects correct ports
- ✅ Detailed error logging
- ✅ No CORS issues
- ✅ Runs locally (secure)

---

## 🔒 Security

- Runs **locally only** on your computer
- Not accessible from internet
- No sensitive data stored
- All communication is local network only

---

## 📞 Support

If you're stuck:

1. Check server console for errors
2. Test printer in browser
3. Verify network connectivity
4. Check firewall settings

**Common IP addresses:**
- Star TSP: Usually starts with `10.25.x.x` or `192.168.x.x`
- Epson: Usually starts with `192.168.x.x`

---

## 📦 Files Included

```
printer-server/
├── server.js           # Main server code
├── package.json        # Dependencies
├── README.md          # This file
└── node_modules/      # Packages (after npm install)
```

---

## ✅ Success Checklist

Before reporting issues, verify:

- [ ] Node.js installed (`node --version`)
- [ ] Dependencies installed (`npm install` completed)
- [ ] Server starts successfully
- [ ] Health check works
- [ ] Printer on same network
- [ ] Correct IP address
- [ ] No firewall blocking

---

**Made with ❤️ By Circular Byte Private Limited for Restaurant SaaS**