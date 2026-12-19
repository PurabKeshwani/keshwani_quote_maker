import {
  Cctv,
  Camera,
  Webcam,
  Server,
  HardDrive,
  Network,
  BatteryCharging,
  Cpu,
  Router,
  Keyboard,
  Mouse,
  PcCase,
  Cable,
  Drill,
  Wrench,
  ShieldCheck,
  Fan,
  MemoryStick,
  CircuitBoard,
  Monitor,
  Microchip,
  Volume2,
  Wifi,
  Laptop,
  Bell,
  Siren,
  Radio,
  RadioTower,
  PlugZap,
  Battery,
  Mic,
  CardSim,
  Printer,
  Box,
  EthernetPort,
  Gamepad2,
  SquareDashed,
  Plug,
  type LucideIcon,
} from "lucide-react";
const glyphs: Record<string, LucideIcon> = {
  PC: PcCase,
  "Gaming PC": Gamepad2,
  Monitor,
  Processor: Cpu,
  Motherboard: CircuitBoard,
  Memory: MemoryStick,
  Storage: HardDrive,
  Graphics: Microchip,
  Cabinet: PcCase,
  Power: PlugZap,
  Cooling: Fan,
  Keyboard,
  Mouse,
  "Wi-Fi": Wifi,
  Printer,
  Laptop,
  Audio: Volume2,
  Security: ShieldCheck,
  Tools: Wrench,
  Box,
  CCTV: Cctv,
  Camera,
  "PTZ camera": Webcam,
  Doorbell: Bell,
  RJ45: EthernetPort,
  "Network cable": Cable,
  Balun: Plug,
  "Junction box": SquareDashed,
  Server,
  "PoE switch": Network,
  Router,
  "Access point": RadioTower,
  "CCTV power": BatteryCharging,
  UPS: PlugZap,
  Battery,
  "Hard disk": HardDrive,
  "SD card": CardSim,
  Microphone: Mic,
  Siren,
  Sensor: Radio,
  Installation: Drill,
};
const paths: Record<string, string> = {
  "Dome camera":
    "M2 7h20v4H2z M4 11a8 8 0 0 0 16 0 M11 14a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M5 4h14",
  "Bullet camera":
    "M3 5l15 4-2 8-15-4z M18 11l4-.5-2 7-4-2 M8 15l-2 5H2 M2 17v6 M4 3l17 4",
  "IP camera":
    "M3 6h12v12H3z M15 10l6-3v10l-6-3 M7 10v4 M10 14v-4h2v2h-2 M6 3h6",
  "Wi-Fi camera":
    "M4 5q8-6 16 0M7 8q5-4 10 0M10 11q2-2 4 0M7 14h10a3 3 0 0 1 3 3v4H4v-4a3 3 0 0 1 3-3 M10 17.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  "Solar panel":
    "M5 4h14l3 13H2z M10 4L9 17 M14 4l1 13 M4 10h16 M12 17v4 M8 21h8",
  "Solar camera":
    "M3 3h16l2 6H1z M9 3 8 9M14 3l1 6M12 9v3 M5 12h11v9H5z M16 15l5-2v7l-5-2",
  "BNC connector":
    "M2 9h4v6H2 M6 7h4v10H6z M10 6h8v12h-8z M18 9h4v6h-4 M12 6V4 M16 18v2 M13 10v4",
  "DC connector": "M1 12h4 M5 8h9v8H5z M14 10h8v4h-8 M8 8v8 M11 8v8",
  Coaxial: "M2 7h8v10H2 M10 9h5v6h-5 M15 11h4v2h-4 M19 12h4 M4 8l4 8 M8 8l-4 8",
  DVR: "M2 5h20v14H2z M5 9h7 M5 13h3 M16 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0 M5 19v2 M19 19v2",
  NVR: "M2 5h20v14H2z M5 10h4v4H5z M12 10h4v4h-4z M19 11v2 M6 19v2 M18 19v2",
  Rack: "M4 2h16v20H4z M4 8h16M4 15h16M7 5h3M7 11.5h3M7 18.5h3 M16 5h1M16 11.5h1M16 18.5h1",
  Mount: "M3 4v16M3 11h10l5-5 M3 15h12l6-7 M15 3l7 6",
  Conduit: "M2 8h13v14h4V4H2z M5 4v4M9 4v4M13 4v4M15 11h4M15 15h4M15 19h4",
};
export function Hardware({
  icon,
  size = 19,
}: {
  icon?: string;
  size?: number;
}) {
  const path = paths[icon ?? ""];
  if (path)
    return (
      <svg
        className="lucide"
        aria-hidden
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    );
  const Component = glyphs[icon ?? ""] ?? Box;
  return <Component size={size} />;
}
