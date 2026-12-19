import type { Template } from "../supabase/functions/_shared/shop";
import { validArt, type Art } from "../supabase/functions/_shared/art";
const shades = {
  Graphite: ["#90a6ac", "#33424d", "#1d2c37"],
  Silver: ["#ccdadd", "#899ca5", "#5e7683"],
  White: ["#e5eeee", "#b7c9cc", "#f1f6f4"],
};
const palette = {
  Teal: ["#218d83", "#90d2ca", "#59e4ce"],
  Blue: ["#306da5", "#94cfee", "#57ccff"],
  Gold: ["#b06b19", "#f1c781", "#ffbb48"],
  Coral: ["#bc4a41", "#f2aaa1", "#ff7566"],
  Ice: ["#477b8f", "#c0e4ef", "#97eeff"],
  Lime: ["#598538", "#bbdb92", "#b4ef61"],
};
export function inferred(b: Template): Art {
  if (validArt(b.art)) return b.art;
  const title = b.name.toLowerCase();
  const all = [title, b.group, ...b.items.filter((x) => x[2]).map((x) => x[0])]
    .join(" ")
    .toLowerCase();
  const result: Art = {
    device: "Tower",
    front: "Monitor",
    finish: /refurb|white/.test(all) ? "Silver" : "Graphite",
    accent: /ryzen/.test(all) ? "Blue" : "Teal",
  };
  if (/cctv|dvr|nvr|camera/.test(all)) {
    result.device = /solar/.test(all)
      ? "Solar panel"
      : /nvr|ip cam/.test(all)
        ? "NVR"
        : "DVR";
    result.front = /dome/.test(all) ? "Dome camera" : "Bullet camera";
  } else if (/server|rack/.test(title)) {
    result.device = "Server";
    result.front = "Router";
  } else if (/laptop|notebook/.test(title)) {
    result.device = "Laptop";
    result.front = "None";
  } else if (/printer/.test(title)) {
    result.device = "Printer";
    result.front = "Monitor";
  } else if (/gaming|\brtx|\bgtx|\brx ?[0-9]/.test(all)) {
    result.device = "Gaming tower";
    result.accent = "Coral";
  }
  if (/dual monitor/.test(title)) result.front = "Dual monitors";
  if (/tower only|cpu only/.test(title)) result.front = "None";
  return result;
}
const black = "#14232d",
  dark = "#1c2c36",
  mid = "#52636e",
  pale = "#c6d6d9",
  white = "#edf4f3";
function Equipment({ type, art }: { type: string; art: Art }) {
  const [top, side, face] = shades[art.finish];
  const [screen, light, led] = palette[art.accent];
  const line = art.finish === "White" ? mid : "#778b95";
  const status = art.finish === "White" ? screen : led;
  const display = (
    <>
      <rect x="3" y="30" width="138" height="98" rx="7" fill={black} />
      <path fill={screen} d="M13 40h118v75H13z" />
      <path fill={light} d="M13 40h118v6L13 104z" />
    </>
  );
  const lens = (
    <>
      <circle r="30" fill={black} />
      <circle r="21" fill={mid} />
      <circle r="15" fill={screen} />
      <circle r="10" fill={dark} />
      <circle cx="-5" cy="-6" r="5" fill={light} />
    </>
  );
  switch (type) {
    case "Monitor":
    case "All-in-one":
      return (
        <>
          <path d="M61 118h22v36h32v11H29v-11h32z" fill={mid} />
          {display}
          {type === "All-in-one" && <path fill={pale} d="M3 113h138v18H3z" />}
        </>
      );
    case "Dual monitors":
      return (
        <>
          <g transform="translate(0 -3) scale(.8)">
            <Equipment type="Monitor" art={art} />
          </g>
          <g transform="translate(30 42) scale(.82)">
            <Equipment type="Monitor" art={art} />
          </g>
        </>
      );
    case "Keyboard":
      return (
        <>
          <path d="M11 113h122l11 47H0z" fill={mid} />
          <path d="M1 156h142v8H1z" fill={black} />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={"M13 " + (122 + i * 11) + "h118"}
              stroke={i === 2 ? led : white}
              strokeWidth="6"
              strokeDasharray="9 4"
            />
          ))}
        </>
      );
    case "Laptop":
      return (
        <>
          <g transform="translate(7 6) scale(.9)">{display}</g>
          <path fill={mid} d="M10 120h124l10 30H0z" />
          <path fill={black} d="M0 150h144v9H0z" />
          <path fill={pale} d="M51 141h42v8H51z" />
        </>
      );
    case "DVR":
    case "NVR":
    case "Recorder":
    case "Router": {
      const router = type === "Router";
      return (
        <>
          {router && (
            <path
              stroke={mid}
              strokeWidth="9"
              strokeLinecap="round"
              d="M16 100 6 23M125 100l12-77"
            />
          )}
          <path fill={top} d="M3 90l28-27h109l-24 27z" />
          <path fill={side} d="M116 90l24-27v50l-24 29z" />
          <path fill={face} d="M3 90h113v52H3z" />
          <path fill={status} d="M13 101h10v9H13zM28 101h10v9H28z" />
          <circle cx="101" cy="130" r="4" fill={status} />
          {type === "DVR" ? (
            <rect x="51" y="104" width="52" height="7" fill={line} />
          ) : (
            <path
              d="M52 121h53"
              stroke={line}
              strokeWidth="12"
              strokeDasharray="10 5"
            />
          )}
        </>
      );
    }
    case "Bullet camera":
      return (
        <>
          <path stroke={mid} fill="none" strokeWidth="15" d="M101 104v42h30" />
          <path fill={side} d="M122 120h15v51h-15z" />
          <g transform="rotate(-18 72 90)">
            <rect x="36" y="48" width="100" height="80" rx="18" fill={top} />
            <path fill={pale} d="M36 46h96v22H36z" />
            <path fill={side} d="M39 106h95q-2 23-22 23H39Z" />
            <circle cx="38" cy="88" r="37" fill={white} />
            <g transform="translate(38 88)">{lens}</g>
            <path d="M88 81h31" stroke={screen} strokeWidth="6" />
          </g>
        </>
      );
    case "Dome camera":
      return (
        <>
          <path fill={mid} d="M13 80a59 65 0 0 0 118 0z" />
          <g transform="translate(78 110)">{lens}</g>
          <path fill={pale} d="M2 50Q72 27 142 50V80Q72 107 2 80Z" />
          <ellipse fill={white} cx="72" cy="50" rx="70" ry="16" />
          <circle cx="29" cy="73" r="4" fill={screen} />
        </>
      );
    case "Wi-Fi camera":
      return (
        <>
          <path fill={side} d="M16 169q8-50 56-50t56 50z" />
          <circle cx="72" cy="82" r="59" fill={pale} />
          <g transform="translate(72 84) scale(1.55)">{lens}</g>
          <circle fill={screen} cx="72" cy="155" r="5" />
        </>
      );
    case "Solar panel":
      return (
        <>
          <path fill={mid} d="M65 105h16v49h39v13H26v-13h39Z" />
          <g transform="translate(26 19) skewX(-9)">
            <rect
              width="117"
              height="114"
              fill="#36627d"
              stroke={mid}
              strokeWidth="7"
            />
            <path
              d="M39 1v113M78 1v113M0 38h117M0 76h117"
              stroke={pale}
              strokeWidth="5"
            />
          </g>
        </>
      );
    case "Printer":
      return (
        <>
          <path fill={pale} d="M24 18h96v74H24z" />
          <path stroke={mid} strokeWidth="6" d="M36 39h72M36 54h49" />
          <rect x="4" y="71" width="136" height="75" rx="10" fill={side} />
          <path fill={black} d="M20 111h104v35H20z" />
          <path fill={white} d="M30 126h84l10 48H20z" />
          <circle cx="119" cy="91" r="6" fill={led} />
        </>
      );
    case "Projector":
      return (
        <>
          <path fill={pale} d="m4 76 15-36h106l15 36v64H4z" />
          <rect x="4" y="75" width="136" height="65" rx="9" fill={mid} />
          <g transform="translate(102 107) scale(.91)">{lens}</g>
          <path
            stroke={black}
            strokeWidth="7"
            d="M18 93h38m-38 14h38m-38 14h38"
          />
        </>
      );
    case "Phone":
    case "Fingerprint reader":
      return (
        <>
          <rect fill={side} x="20" y="14" width="104" height="164" rx="16" />
          <rect x="31" y="27" width="82" height="61" fill={screen} />
          <path fill={light} d="M31 27h82L31 78Z" />
          {type === "Fingerprint reader" ? (
            <g
              fill="none"
              stroke={status}
              strokeWidth="5"
              strokeLinecap="round"
            >
              <path d="M44 133c0-41 56-41 56 0v13M51 154q3-8 3-21c0-27 36-27 36 0q0 16-4 25M61 159q4-12 4-26c0-11 14-11 14 0q0 14-6 28" />
            </g>
          ) : (
            [106, 128, 150].map((y) => (
              <path
                key={y}
                stroke={pale}
                strokeWidth="12"
                strokeDasharray="16 9"
                d={"M42 " + y + "h65"}
              />
            ))
          )}
        </>
      );
    case "CPU":
      return (
        <>
          <path fill={screen} d="M8 32h128v128H8z" />
          <path
            d="M17 44h110v104H17Z"
            stroke="#f2c96b"
            strokeWidth="12"
            strokeDasharray="6 7"
            fill={side}
          />
          <rect x="33" y="57" width="78" height="77" rx="6" fill={pale} />
          <path fill={white} d="M38 64h65l-65 50Z" />
        </>
      );
    case "Battery":
      return (
        <>
          <path fill={mid} d="M13 52h26v20H13zM105 52h26v20h-26z" />
          <rect fill={side} y="66" width="144" height="83" rx="8" />
          <path fill={led} d="m78 74-32 39h21l-6 29 36-44H77z" />
        </>
      );
    case "Speaker":
    case "UPS":
    case "Rack":
    case "Server": {
      return (
        <>
          <path fill={top} d="M9 24 42 9h93L105 24Z" />
          <path fill={side} d="M105 24l30-15v151l-30 21z" />
          <path fill={face} d="M9 24h96v157H9z" />
          {type === "Speaker" ? (
            <>
              <circle fill={black} cx="57" cy="127" r="38" />
              <circle fill={screen} cx="57" cy="127" r="20" />
              <circle fill={black} cx="57" cy="62" r="22" />
              <circle fill={led} cx="57" cy="62" r="10" />
            </>
          ) : type === "UPS" ? (
            <>
              <rect x="26" y="45" width="62" height="38" fill={screen} />
              <path
                stroke={line}
                strokeWidth="7"
                d="M26 122h62m-62 15h62m-62 15h62"
              />
            </>
          ) : (
            [0, 1, 2, 3, 4].map((i) => (
              <g key={i} transform={"translate(18 " + (34 + 28 * i) + ")"}>
                <rect width="78" height="22" fill={black} />
                <circle cx="66" cy="11" r="4" fill={led} />
                <path d="M7 11h41" stroke={line} strokeWidth="5" />
              </g>
            ))
          )}
        </>
      );
    }
    default:
      return (
        <>
          <path fill={top} d="M0 25 62 1l82 18-57 24Z" />
          <path fill={side} d="M0 25 87 43v147L0 164Z" />
          <path fill={face} d="M87 43 144 19v148l-57 23Z" />
          <path
            stroke={line}
            strokeWidth="3"
            fill="none"
            d="M143 20 87 43v146l56-22"
          />
          <path fill={black} d="M10 40 78 54v116l-68-19Z" />
          <path fill={side} d="M19 49 69 60v70l-50-13z" />
          <path fill={status} d="M101 51l20-8v6l-20 8Z" />
          <circle cx="133" cy="42" r="4" fill={status} />
          {type === "Gaming tower" ? (
            <>
              {[86, 137].map((y) => (
                <g key={y} transform={"translate(116 " + y + ") skewY(-18)"}>
                  <ellipse
                    rx="20"
                    ry="21"
                    fill={black}
                    stroke={status}
                    strokeWidth="5"
                  />
                  <circle r="8" fill={screen} />
                </g>
              ))}
              <path fill={led} d="M18 53 69 65v5L18 58Z" />
            </>
          ) : (
            <>
              <path
                fill={line}
                d="M101 66 134 54v5l-33 12zm0 12 33-12v5l-33 12z"
              />
              <path fill={status} d="M112 106h7v47h-7z" />
            </>
          )}
        </>
      );
  }
}
export function BuildMark({ build }: { build: Template }) {
  const art = inferred(build);
  const solo = art.front === "None";
  const low = [
    "DVR",
    "NVR",
    "Router",
    "Printer",
    "Laptop",
    "All-in-one",
    "Projector",
  ].includes(art.device);
  const foreground =
    art.front === "Monitor"
      ? "translate(4 50) scale(.84)"
      : art.front === "Keyboard"
        ? "translate(0 46) scale(.91)"
        : art.front === "Recorder" || art.front === "Router"
          ? "translate(0 58) scale(.93)"
          : art.front === "Dome camera" || art.front === "Bullet camera"
            ? "translate(2 63) scale(.79)"
            : "translate(1 46) scale(.84)";
  return (
    <svg
      className="build-art"
      role="img"
      aria-label={
        build.name + " · " + art.device + (solo ? "" : " + " + art.front)
      }
      viewBox="0 0 200 200"
      width="46"
      height="46"
    >
      <g
        transform={
          solo
            ? "translate(28 4)"
            : low
              ? "translate(54 -18)"
              : "translate(54 4)"
        }
      >
        <Equipment type={art.device} art={art} />
      </g>
      {!solo && (
        <g transform={foreground}>
          <Equipment type={art.front} art={art} />
        </g>
      )}
    </svg>
  );
}
