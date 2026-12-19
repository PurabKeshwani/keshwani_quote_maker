import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  LoaderCircle,
  LockKeyhole,
  LockKeyholeOpen,
} from "lucide-react";
import { request, type Access } from "./managerApi";

function Circuit({ step }: { step: number }) {
  return (
    <svg
      viewBox="0 0 1440 840"
      className="circuit"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      {[0, 1, 2, 3].map((i) => (
        <g
          key={i}
          transform={
            "translate(" +
            (i % 2 ? 1440 : 0) +
            " " +
            (i >= 2 ? 840 : 0) +
            ") scale(" +
            (i % 2 ? -1 : 1) +
            " " +
            (i >= 2 ? -1 : 1) +
            ")"
          }
        >
          {Array.from({ length: 13 }, (_, n) => {
            const y = 402 - 20 * n,
              x = 415 - n * 17,
              reach = 56 + (n % 4) * 24;
            const line =
              "M " +
              x +
              " " +
              y +
              " h -" +
              reach +
              " l -" +
              (n % 3 === 0 ? 54 : 94) +
              " -" +
              (n % 3 === 0 ? 54 : 94) +
              " H -60";
            return (
              <g key={n} className={n % 4 < step ? "current" : ""}>
                <path d={line} />
                <circle cx={x} cy={y} r={n % 3 === 0 ? 5 : 3} />
                <path
                  className="pulse"
                  pathLength={100}
                  d={line}
                  style={{ animationDelay: -((i * 5 + n * 7) % 20) / 3 + "s" }}
                />
              </g>
            );
          })}
          {Array.from({ length: 9 }, (_, n) => (
            <g key={"top" + n} className={n < step * 2 ? "current" : ""}>
              <path
                d={
                  "M " +
                  (697 - n * 22) +
                  " " +
                  (155 - (n % 4) * 18) +
                  " v-40 l-56 -56 V-100"
                }
              />
              <circle cx={697 - n * 22} cy={155 - (n % 4) * 18} r="3" />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
export default function Pin({ enter }: { enter: (a: Access) => void }) {
  const [pin, write] = useState("");
  const [state, status] = useState<"idle" | "busy" | "success" | "error">(
    "idle",
  );
  const [error, report] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  async function unlock(digits: string) {
    if (busy.current || digits.length !== 4) return;
    busy.current = true;
    status("busy");
    try {
      const a = await request<Access>("unlock", "", { pin: digits });
      status("success");
      setTimeout(() => enter(a), 380);
    } catch (e) {
      busy.current = false;
      status("error");
      report((e as Error).message);
      input.current?.select();
    }
  }
  return (
    <div className={"manager-gate " + state}>
      <div className="manage-head">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          Keshwani Computers
        </div>
        <a href="/">
          <ArrowLeft /> Quote Maker
        </a>
      </div>
      <Circuit step={pin.length} />
      <form
        className="pin-form"
        onSubmit={(e) => {
          e.preventDefault();
          void unlock(pin);
        }}
      >
        <div className="chip">
          <div>
            {state === "success" ? <LockKeyholeOpen /> : <LockKeyhole />}
          </div>
        </div>
        <h1>Manager access</h1>
        <label htmlFor="pin">Enter your 4-digit PIN</label>
        <div className="pin-box">
          <div aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={
                  pin.length > i ? "filled" : pin.length === i ? "next" : ""
                }
              />
            ))}
          </div>
          <input
            id="pin"
            ref={input}
            autoFocus
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            readOnly={state === "busy" || state === "success"}
            value={pin}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
              write(digits);
              status("idle");
              if (digits.length === 4) void unlock(digits);
            }}
          />
        </div>
        <div className="pin-feedback" aria-live="polite">
          {state === "error" ? (
            error
          ) : state === "busy" ? (
            <>
              <LoaderCircle />
              Unlocking…
            </>
          ) : state === "success" ? (
            "Unlocked"
          ) : (
            <button className="primary" disabled={pin.length !== 4}>
              Unlock <ArrowRight />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
