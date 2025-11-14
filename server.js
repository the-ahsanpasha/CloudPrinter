// server.js - Printer Bridge Server
// This server runs locally to bypass CORS restrictions
// Installation: npm install express body-parser node-fetch@2 cors
// Run: node server.js

const express = require('express');
const bodyParser = require('body-parser');
const fetch = require('node-fetch');
const cors = require('cors');
const net = require('net');

const app = express();
const PORT = 3804;

// Enable CORS for all origins (safe since it's local)
app.use(cors());
app.use(bodyParser.json());

// ================================
// PRINTER TYPES
// ================================
const PRINTER_TYPES = {
  EPSON: 'epson',
  STAR_TSP: 'star_tsp',
  SUNMI: 'sunmi',
  CUSTOM_API: 'custom_api',
  HP: 'hp'
};


// ================================
// ESC/POS COMMANDS
// ================================
const ESC = '\x1B';
const GS = '\x1D';

const ESC_POS_COMMANDS = {
  INIT: ESC + '@',
  BOLD_ON: ESC + 'E' + '\x01',
  BOLD_OFF: ESC + 'E' + '\x00',
  ALIGN_CENTER: ESC + 'a' + '\x01',
  ALIGN_LEFT: ESC + 'a' + '\x00',
  CUT: GS + 'V' + '\x00',
  FEED: ESC + 'd' + '\x03',
  TEXT_SIZE_NORMAL: GS + '!' + '\x00',
  TEXT_SIZE_DOUBLE: GS + '!' + '\x11',
};

// ================================
// GENERATORS
// ================================
const generateRawESCPOS = (content, options = {}) => {
  const { bold = false, fontSize = 'normal', cut = true } = options;
  let commands = ESC_POS_COMMANDS.INIT;
  if (fontSize === 'large') commands += ESC_POS_COMMANDS.TEXT_SIZE_DOUBLE;
  if (bold) commands += ESC_POS_COMMANDS.BOLD_ON;
  commands += content;
  if (bold) commands += ESC_POS_COMMANDS.BOLD_OFF;
  if (cut) commands += '\n\n\n' + ESC_POS_COMMANDS.CUT;
  return commands;
};

const generateEpsonXML = (content, options = {}) => {
  const { bold = false, cut = true } = options;
  let xml = `<?xml version="1.0" encoding="utf-8"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
<s:Body>
<epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">`;
  xml += bold ? `<text style="bold">${content}</text>` : `<text>${content}</text>`;
  if (cut) xml += `<feed line="3"/><cut/>`;
  xml += `</epos-print></s:Body></s:Envelope>`;
  return xml;
};

const generateStarCommands = (content, options = {}) => {
  const { bold = false, cut = true } = options;
  let cmd = '\x1b\x1d\x61\x01'; // Initialize
  if (bold) cmd += '\x1b\x45';
  cmd += content;
  if (bold) cmd += '\x1b\x46';
  if (cut) cmd += '\n\n\n\x1b\x64\x02';
  return cmd;
};

// ================================
// TICKETS
// ================================
const generateTestTicket = (printerType) => {
  const content = `***** TEST TICKET *****\nRestaurant SaaS\nPrinter Connected!\nDate: ${new Date().toLocaleString()}\n`;
  switch (printerType) {
    case PRINTER_TYPES.EPSON: return generateEpsonXML(content);
    case PRINTER_TYPES.STAR_TSP: return generateStarCommands(content);
    case PRINTER_TYPES.HP: return content; // Plain text only
    case PRINTER_TYPES.CUSTOM_API: return content;
     
    default: return generateRawESCPOS(content);
  }
};

const generateKitchenTicket = (order, printerType) => {
  let content = `***** KITCHEN ORDER *****\n\nOrder # ${order.orderId}\nTable: ${order.table}\n\nItems:\n------------------------\n`;
  order.items.forEach(item => {
    content += ` ${item.qty}x ${item.name}\n`;
    if (item.extras?.length) item.extras.forEach(extra => content += `   + ${extra}\n`);
  });
  if (order.notes) content += `\nNotes:\n${order.notes}\n`;
  content += `------------------------\nTime: ${new Date().toLocaleTimeString()}\n`;
  switch (printerType) {
    case PRINTER_TYPES.EPSON: return generateEpsonXML(content);
    case PRINTER_TYPES.STAR_TSP: return generateStarCommands(content);
    default: return generateRawESCPOS(content);
  }
};

const generateReceipt = (order, printerType) => {
  let content = `***** RECEIPT *****\n\n`;
  content += `Order # ${order.orderId}\n`;
  content += `Table: ${order.table}\n`;
  content += `Date: ${new Date().toLocaleString()}\n\n`;
  content += `--------------------------------\n`;
  
  order.items.forEach(item => {
    content += `${item.name}\n`;
    content += ` ${item.qty} x $${item.price.toFixed(2)} = $${(item.qty * item.price).toFixed(2)}\n`;
  });
  
  content += `--------------------------------\n`;
  content += `Subtotal: $${order.subtotal.toFixed(2)}\n`;
  content += `Tax: $${order.tax.toFixed(2)}\n`;
  content += `TOTAL: $${order.total.toFixed(2)}\n\n`;
  content += `Thank you for dining with us!\n`;
  
  switch (printerType) {
    case PRINTER_TYPES.EPSON: return generateEpsonXML(content);
    case PRINTER_TYPES.STAR_TSP: return generateStarCommands(content);
    default: return generateRawESCPOS(content);
  }
};

// ================================
// ADAPTERS
// ================================
class EpsonAdapter {
  async print(settings, data) {
    const deviceId = settings.deviceId || 'local_printer';
    const endpoints = [
      { port: settings.printerPort, path: `/cgi-bin/epos/service.cgi?devid=${deviceId}&timeout=10000` },
      { port: '8008', path: `/cgi-bin/epos/service.cgi?devid=${deviceId}&timeout=10000` },
      { port: '80', path: `/cgi-bin/epos/service.cgi?devid=${deviceId}&timeout=10000` },
    ];
    
    for (const ep of endpoints) {
      try {
        const url = `http://${settings.printerIp}:${ep.port}${ep.path}`;
        console.log('Trying Epson endpoint:', url);
        
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        
        const res = await fetch(url, { 
          method: 'POST', 
          headers: { 'Content-Type': 'text/xml; charset=utf-8' }, 
          body: data, 
          signal: controller.signal 
        });
        
        clearTimeout(timeout);
        
        if (res.ok) {
          console.log('✅ Epson print successful');
          return { success: true, response: await res.text() };
        }
      } catch (err) {
        console.log('❌ Epson endpoint failed:', err.message);
        continue;
      }
    }
    
    return { success: false, error: 'Cannot connect to Epson printer. Check IP and ensure ePOS is enabled.' };
  }
}

class StarTSPAdapter {
  async print(settings, data) {
    const endpoints = [
      { port: '80', path: '/StarWebPRNT/SendMessage' },
      { port: '8080', path: '/StarWebPRNT/SendMessage' },
      { port: settings.printerPort, path: '/StarWebPRNT/SendMessage' },
      { port: '80', path: '/cgi-bin/StarWebPRNT/SendMessage' },
    ];
    
    for (const ep of endpoints) {
      try {
        const url = `http://${settings.printerIp}:${ep.port}${ep.path}`;
        console.log('Trying Star TSP endpoint:', url);
        
        const formData = new URLSearchParams();
        formData.append('request', data);
        
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        
        const res = await fetch(url, { 
          method: 'POST', 
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, 
          body: formData.toString(), 
          signal: controller.signal 
        });
        
        clearTimeout(timeout);
        
        if (res.ok) {
          console.log('✅ Star TSP print successful');
          return { success: true, response: await res.text() };
        }
      } catch (err) {
        console.log('❌ Star TSP endpoint failed:', err.message);
        continue;
      }
    }
    
    return { success: false, error: 'Cannot connect to Star TSP printer. Ensure StarWebPRNT is enabled.' };
  }
}

class SunmiAdapter {
  async print(settings, data) {
    const ports = [settings.printerPort, '9100', '80'];
    
    for (const port of ports) {
      try {
        const url = `http://${settings.printerIp}:${port}/print`;
        console.log('Trying Sunmi endpoint:', url);
        
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        
        const res = await fetch(url, { 
          method: 'POST', 
          headers: { 'Content-Type': 'text/plain' }, 
          body: data, 
          signal: controller.signal 
        });
        
        clearTimeout(timeout);
        
        if (res.ok) {
          console.log('✅ Sunmi print successful');
          return { success: true, response: await res.text() };
        }
      } catch (err) {
        console.log('❌ Sunmi endpoint failed:', err.message);
        continue;
      }
    }
    
    return { success: false, error: 'Cannot connect to Sunmi printer.' };
  }
}

class PrinterFactory {
  static getAdapter(type) {
    switch (type) {
      case PRINTER_TYPES.EPSON: return new EpsonAdapter();
      case PRINTER_TYPES.STAR_TSP: return new StarTSPAdapter();
      case PRINTER_TYPES.SUNMI: return new SunmiAdapter();
    
      case PRINTER_TYPES.HP: return new HPAdapter();
     
      case PRINTER_TYPES.CUSTOM_API: return new CustomApiAdapter(); // now exists
           
      default: throw new Error('Unsupported printer type.');
    }
  }
}


class HPAdapter {
  async print(settings, data) {
    return new Promise((resolve) => {
      const printerIp = settings.printerIp;
      const port = Number(settings.printerPort) || 9100; // Make sure port is 9100

      const client = new net.Socket();
      let resolved = false;

      client.setTimeout(8000);

      client.connect(port, printerIp, () => {
        console.log(`🖨️ Connected to HP printer at ${printerIp}:${port}, sending data...`);
        client.write(Buffer.from(data, 'utf8'), () => client.end());
      });

      client.on('close', () => {
        if (!resolved) {
          console.log('✅ HP print complete');
          resolved = true;
          resolve({ success: true });
        }
      });

      client.on('error', (err) => {
        if (!resolved) {
          console.log('❌ HP print error:', err.message);
          resolved = true;
          resolve({ success: false, error: err.message });
        }
        client.destroy();
      });

      client.on('timeout', () => {
        if (!resolved) {
          console.log('❌ HP printer timeout');
          resolved = true;
          resolve({ success: false, error: 'Timeout connecting to HP printer' });
        }
        client.destroy();
      });
    });
  }
}


class CustomApiAdapter {
  async print(settings, data) {
    const url = settings.customUrl;
    const method = settings.method || 'POST';
    const headers = settings.customHeaders || { 'Content-Type': 'application/json' };

    try {
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({ data }), // or just `data` if API expects raw text
      });

      if (!res.ok) {
        const text = await res.text();
        console.log('❌ Custom API print failed:', res.status, text);
        return { success: false, error: `Status ${res.status}: ${text}` };
      }

      console.log('✅ Custom API print successful');
      return { success: true, response: await res.text() };
    } catch (err) {
      console.log('❌ Custom API print error:', err.message);
      return { success: false, error: err.message };
    }
  }
}


// ================================
// API ROUTES
// ================================

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Printer server is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Print test ticket
app.post('/print/test', async (req, res) => {
  try {
    console.log('\n📄 Test Print Request:', req.body);
    const settings = req.body;
    
    const data = generateTestTicket(settings.printerType);
    const adapter = PrinterFactory.getAdapter(settings.printerType);
    const result = await adapter.print(settings, data);
    
    console.log('Result:', result.success ? '✅ Success' : '❌ Failed');
    res.json(result);
  } catch (error) {
    console.error('❌ Test print error:', error);
    res.json({ success: false, error: error.message });
  }
});

// Print kitchen ticket
app.post('/print/kitchen', async (req, res) => {
  try {
    console.log('\n🍳 Kitchen Print Request');
    const { printerType, printerIp, printerPort, deviceId, order } = req.body;
    
    if (!order) {
      return res.json({ success: false, error: 'Order data required' });
    }
    
    const data = generateKitchenTicket(order, printerType);
    const adapter = PrinterFactory.getAdapter(printerType);
    const result = await adapter.print({ printerType, printerIp, printerPort, deviceId }, data);
    
    console.log('Result:', result.success ? '✅ Success' : '❌ Failed');
    res.json(result);
  } catch (error) {
    console.error('❌ Kitchen print error:', error);
    res.json({ success: false, error: error.message });
  }
});

// Print receipt
app.post('/print/receipt', async (req, res) => {
  try {
    console.log('\n🧾 Receipt Print Request');
    const { printerType, printerIp, printerPort, deviceId, order } = req.body;
    
    if (!order) {
      return res.json({ success: false, error: 'Order data required' });
    }
    
    const data = generateReceipt(order, printerType);
    const adapter = PrinterFactory.getAdapter(printerType);
    const result = await adapter.print({ printerType, printerIp, printerPort, deviceId }, data);
    
    console.log('Result:', result.success ? '✅ Success' : '❌ Failed');
    res.json(result);
  } catch (error) {
    console.error('❌ Receipt print error:', error);
    res.json({ success: false, error: error.message });
  }
});

// Ping printer
app.get('/printer/ping', async (req, res) => {
  try {
    const ip = req.query.ip;
    console.log('\n🔍 Ping Request:', ip);
    
    if (!ip) {
      return res.json({ online: false, error: 'IP address required' });
    }
    
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    
    await fetch(`http://${ip}`, { 
      method: 'GET', 
      signal: controller.signal 
    });
    
    clearTimeout(timeout);
    console.log('✅ Printer is online');
    res.json({ online: true });
  } catch (e) {
    console.log('❌ Printer offline:', e.message);
    res.json({ online: false, error: e.message });
  }
});

// ================================
// START SERVER
// ================================
app.listen(PORT, () => {
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║   🖨️  PRINTER BRIDGE SERVER STARTED   ║');
  console.log('╚════════════════════════════════════════╝\n');
  console.log(`✅ Server running on: http://localhost:${PORT}`);
  console.log(`✅ Health check: http://localhost:${PORT}/health`);
  console.log('\n📋 Available Endpoints:');
  console.log(`   POST /print/test      - Print test ticket`);
  console.log(`   POST /print/kitchen   - Print kitchen order`);
  console.log(`   POST /print/receipt   - Print customer receipt`);
  console.log(`   GET  /printer/ping    - Check printer status`);
  console.log(`   GET  /health          - Server health check`);
  console.log('\n💡 Press Ctrl+C to stop the server\n');
});