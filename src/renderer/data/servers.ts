export const serversList = [
  {
    key: "CLOUD_FLARE_1",
    name: "Cloudflare",
    ipv4servers: ["1.1.1.1", "1.0.0.1"],
    ipv6servers: ["2606:4700:4700::1111", "2606:4700:4700::1001"],
    avatar: "cloudflare.svg",
    tags: ["Fast", "Privacy", "No Filter", "DNSSEC", "No Log"],
    isPin: false,
  },
  {
    key: "GOOGLE",
    name: "Google Public DNS",
    ipv4servers: ["8.8.8.8", "8.8.4.4"],
    ipv6servers: ["2001:4860:4860::8888", "2001:4860:4860::8844"],
    avatar: "google.svg",
    tags: ["Fast", "Reliable", "No Filter", "DNSSEC", "ECS", "Keep Log"],
    isPin: false,
  },
  {
    key: "ADGUARD_1",
    name: "AdGuard DNS Default",
    ipv4servers: ["94.140.14.14", "94.140.15.15"],
    ipv6servers: ["2a10:50c0::ad1:ff", "2a10:50c0::ad2:ff"],
    avatar: "adguard.svg",
    tags: ["Ads Blocking", "Tracking Block", "Privacy", "DNSSEC", "Keep Log"],
    isPin: false,
  },
  {
    key: "OPEN_DNS_1",
    name: "OpenDNS",
    ipv4servers: ["208.67.222.222", "208.67.220.220"],
    ipv6servers: ["2620:119:35::35", "2620:119:53::53"],
    avatar: "opendns.svg",
    tags: ["Reliable", "Security", "ECS", "Keep Log"],
    isPin: false,
  },
  {
    key: "NORTON",
    name: "Norton ConnectSafe",
    ipv4servers: ["199.85.126.10", "199.85.126.20"],
    ipv6servers: [],
    avatar: "norton.svg",
    tags: ["Security", "Legacy", "Keep Log"],
    isPin: false,
  }
];

export type DNSServer = (typeof serversList)[number];