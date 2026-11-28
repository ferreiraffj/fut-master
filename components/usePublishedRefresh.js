import { useEffect } from "react";
import { useRouter } from "next/router";

export default function usePublishedRefresh(active) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let pending = false;
    async function refresh() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        await router.replace(router.asPath, undefined, { scroll: false });
      } catch {
        // A próxima consulta pode recuperar uma falha temporária de rede.
      } finally {
        pending = false;
      }
    }
    const timer = window.setInterval(refresh, 30000);
    return () => window.clearInterval(timer);
  }, [active, router]);
}
