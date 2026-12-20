import { useEffect, useState } from "react";
const query = window.matchMedia(
  "(max-width: 959px), (pointer: coarse) and (max-width: 1100px)",
);
export function usePhone() {
  const [phone, set] = useState(query.matches);
  useEffect(() => {
    const update = () => set(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return phone;
}
