/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/sessao.ts
 * O que é: Quem está logado no frontend.
 * ⛔ NÃO guardar senha/token aqui.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";

export type Usuario = {
  id: string; username: string; handle: string | null; bio: string | null;
  cidade: string | null; bairro: string | null; papel: string;
  avatarUrl: string | null; capaUrl: string | null;
  strikes: number; restritoAte: string | null; suspenso: number; isAdmin: boolean;
};

export function useMe() {
  return useQuery<Usuario | null>({
    queryKey: ["/api/me"],
    queryFn: async () => {
      const r = await fetch("/api/me", { credentials: "include" });
      if (r.status === 401) return null;
      if (!r.ok) throw new Error("Erro de sessão");
      return r.json();
    },
    retry: false,
  });
}

export function useInvalidarSessao() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["/api/me"] });
}

export async function arquivoParaBase64(arquivo: File): Promise<string> {
  const buffer = await arquivo.arrayBuffer();
  let binario = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  }
  return btoa(binario);
}
