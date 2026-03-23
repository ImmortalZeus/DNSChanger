# DNS Changer

A modern, lightweight DNS changer application for Windows with built-in DNS server testing and latency monitoring.

![DNS Changer](https://img.shields.io/badge/Windows-0078D4?style=flat-square&logo=windows&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-47848F?style=flat-square&logo=electron&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=white)

## The Problem

Changing DNS servers on Windows is a pain. Every time you want to switch (maybe for faster speeds, privacy, or parental controls), you have to:

1. Open **Network & Internet Settings**
2. Click through to **Adapter Options**
3. Find your network adapter
4. Go to **IPv4 Properties** -> Enter 2 DNS addresses
5. Go to **IPv6 Properties** -> Enter 2 more DNS addresses
6. Click OK... and repeat if you have multiple adapters

That's **4 DNS addresses** to look up and type manually. Every. Single. Time.

And let's be honest - who remembers DNS addresses ? You have to search for them every time.

## The Solution

DNS Changer eliminates this frustration:

- **Preset DNS servers** - One-click switching to popular providers (Cloudflare, Google, Quad9, OpenDNS, etc.)
- **Built-in DNS info** - No more searching for addresses; everything is included
- **Latency testing** - See which DNS is fastest for your connection
- **Custom DNS support** - Add your own servers if needed
- **Multi-adapter support** - Apply to specific adapters or all at once

Change your DNS in **3 clicks**: Select server -> Select adapter -> Apply.

## Features

- **Multiple DNS Providers** - Choose from popular DNS servers (Cloudflare, Google, Quad9, OpenDNS, etc.)
- **Custom DNS** - Add your own DNS servers with IPv4 and IPv6 support
- **Latency Testing** - Real-time ping tests with color-coded badges
- **Network Interface Selection** - Apply DNS to specific interfaces or all at once
- **Clear DNS** - Reset DNS to DHCP (automatic) with one click
- **Auto-Start** - Option to launch on Windows startup with admin privileges
- **Dark Mode UI** - Modern, sleek dark interface

## Screenshots

**DNS Server List** - Choose from preset servers with real-time latency testing
![DNS Server List](screenshots/dns-server-list.png)

**Custom DNS Form** - Add your own DNS servers
![Custom DNS](screenshots/custom-dns.png)

## Requirements

- Windows 10 or later
- Administrator privileges (required for DNS changes)

## Installation

### Option 1: Download Installer

Download the latest installer from the [Releases](https://github.com/ImmortalZeus/DNSChanger/releases) page.

### Option 2: Build from Source

```bash
# Clone the repository
git clone https://github.com/ImmortalZeus/DNSChanger.git
cd DNSChanger

# Install dependencies
npm install

# Build and package
npm run package
```

The installer will be created in the `release/` folder.

### Development

```bash
# Run in development mode
npm run dev
```

## Usage

1. **Select a DNS Provider** - Choose from the preset list or enter custom DNS addresses
2. **Select Network Interface** - Apply to a specific interface or all interfaces
3. **Click "Apply DNS"** - The app will request admin privileges if needed
4. **Verify** - Check your network settings to confirm DNS changes

### Custom DNS

To use custom DNS servers:

1. Click the **"Custom"** tab
2. Enable **IPv4** and/or **IPv6**
3. Enter your DNS server addresses (e.g., 1.1.1.1, 8.8.8.8)
4. Click **"Apply DNS"**

## Tech Stack

- **Electron** - Desktop application framework
- **React** - User interface
- **TypeScript** - Type safety
- **Vite** - Fast bundler
- **electron-builder** - Packaging and distribution

## License

This project is licensed under the MIT License.

## Author

**Phạm Đức Duy**

## Roadmap

Planned future improvements:

- [ ] **Online DNS List** - Fetch DNS server lists from online sources for more options
- [ ] **Activity Log** - Log which DNS was applied and when (especially useful for custom DNS)
- [ ] **UI Improvements** - Rework the interface using a CSS framework for better maintainability and a more polished look

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
