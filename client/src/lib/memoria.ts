/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/memoria.ts
 * O que é: Memória local do app: preferências, lugares salvos, sem localização precisa por padrão.
 * ⚠️ CUIDADO: personalização nunca esconde alerta crítico oficial.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useCallback, useEffect, useState } from "react";

/**
 * Memória da R.U.A. (local-first)
 * - Fica só neste aparelho (localStorage). Nada é enviado ao servidor.
 * - Não guarda localização precisa: lugares salvos são rótulos (casa/escola/
 *   trabalho) em nível de cidade/bairro, digitados pela pessoa.
 * - Pode ser pausada (para de aprender/gravar) ou apagada a qualquer momento.
 */

export type CategoriaFeed = "infraestrutura" | "desastres" | "clima" | "politica" | "comunidade" | "mundo";
export type EscopoLocal = "perto" | "bairro" | "cidade" | "estado" | "brasil" | "mundo";
export type CanalNotificacao = "app" | "site" | "whatsapp-futuro";
export type SeveridadeMinima = "normal" | "medium" | "high" | "critical";

export interface LugarSalvo {
  rotulo: string; // ex.: Casa, Escola, Trabalho
  cidadeBairro: string; // texto livre em nível de bairro/cidade, nunca GPS preciso
}

export interface MemoriaRua {
  pausada: boolean;
  categoriasSeguidas: CategoriaFeed[];
  categoriasSilenciadas: CategoriaFeed[];
  escopo: EscopoLocal;
  raioKm: number;
  lugaresSalvos: LugarSalvo[];
  salvos: string[]; // ids de alertas marcados
  lidos: string[];
  dispensados: string[];
  categoriasRecentes: CategoriaFeed[];
  canal: CanalNotificacao;
  severidadeMinima: SeveridadeMinima;
  silencioInicio: string; // "22:00"
  silencioFim: string; // "07:00"
}

export const MEMORIA_PADRAO: MemoriaRua = {
  pausada: false,
  categoriasSeguidas: ["desastres", "clima"],
  categoriasSilenciadas: [],
  escopo: "cidade",
  raioKm: 25,
  lugaresSalvos: [{ rotulo: "Cidade-base", cidadeBairro: "Souto Soares · BA" }],
  salvos: [],
  lidos: [],
  dispensados: [],
  categoriasRecentes: [],
  canal: "app",
  severidadeMinima: "normal",
  silencioInicio: "22:00",
  silencioFim: "07:00",
};

const CHAVE = "rua-memoria-v1";

function ler(): MemoriaRua {
  try {
    const raw = localStorage.getItem(CHAVE);
    if (!raw) return MEMORIA_PADRAO;
    return { ...MEMORIA_PADRAO, ...(JSON.parse(raw) as Partial<MemoriaRua>) };
  } catch {
    return MEMORIA_PADRAO;
  }
}

export function useMemoria() {
  const [memoria, setMemoria] = useState<MemoriaRua>(() =>
    typeof localStorage === "undefined" ? MEMORIA_PADRAO : ler(),
  );

  useEffect(() => {
    if (memoria.pausada) return; // pausada: não grava nada novo
    try {
      localStorage.setItem(CHAVE, JSON.stringify(memoria));
    } catch {
      /* armazenamento indisponível: segue só em memória volátil */
    }
  }, [memoria]);

  const atualizar = useCallback((patch: Partial<MemoriaRua>) => {
    setMemoria((m) => ({ ...m, ...patch }));
  }, []);

  const alternarLista = useCallback(
    (campo: "categoriasSeguidas" | "categoriasSilenciadas" | "salvos" | "lidos" | "dispensados", valor: string) => {
      setMemoria((m) => {
        const lista = m[campo] as string[];
        const nova = lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];
        return { ...m, [campo]: nova };
      });
    },
    [],
  );

  const registrarCategoriaVista = useCallback((categoria: CategoriaFeed) => {
    setMemoria((m) => {
      if (m.pausada) return m;
      const recentes = [categoria, ...m.categoriasRecentes.filter((c) => c !== categoria)].slice(0, 5);
      return { ...m, categoriasRecentes: recentes };
    });
  }, []);

  const apagarMemoria = useCallback(() => {
    try {
      localStorage.removeItem(CHAVE);
    } catch {
      /* ignore */
    }
    setMemoria(MEMORIA_PADRAO);
  }, []);

  const exportarMemoria = useCallback(() => {
    const blob = new Blob([JSON.stringify(memoria, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "memoria-rua.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [memoria]);

  return { memoria, atualizar, alternarLista, registrarCategoriaVista, apagarMemoria, exportarMemoria };
}
