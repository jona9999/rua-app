/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/CreditosEquipe.tsx
 * O que é: créditos separados — criador Jon (@jonqls) e colaboradores
 * @punkzillahc e @hiarlem_gaspar, com foto pública do Instagram quando
 * disponível e iniciais quando não deu pra baixar (nunca foto inventada).
 * ✅ PODE ALTERAR nomes/arrobas mantendo a separação criador x colaboradores.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { Instagram } from "lucide-react";

type Pessoa = {
  nome: string;
  arroba: string;
  papel: string;
  foto?: string;
  iniciais: string;
};

const criador: Pessoa = {
  nome: "Jon",
  arroba: "jonqls",
  papel: "Criador da R.U.A.",
  foto: "/creditos/jonqls.jpg",
  iniciais: "J",
};

const colaboradores: Pessoa[] = [
  {
    nome: "Punkzilla",
    arroba: "punkzillahc",
    papel: "Colaborador",
    foto: "/creditos/punkzillahc.jpg",
    iniciais: "PZ",
  },
  {
    nome: "Hiarlem Gaspar",
    arroba: "hiarlem_gaspar",
    papel: "Colaborador",
    iniciais: "HG",
  },
];

function Cartao({ pessoa, destaque = false }: { pessoa: Pessoa; destaque?: boolean }) {
  return (
    <a
      className={destaque ? "equipe-cartao equipe-criador" : "equipe-cartao"}
      href={`https://www.instagram.com/${pessoa.arroba}/`}
      target="_blank"
      rel="noreferrer"
      aria-label={`Instagram de ${pessoa.nome}, @${pessoa.arroba} — ${pessoa.papel}`}
    >
      {pessoa.foto ? (
        <img src={pessoa.foto} alt={`Foto de perfil de @${pessoa.arroba} no Instagram`} loading="lazy" />
      ) : (
        <span className="equipe-iniciais" aria-hidden>{pessoa.iniciais}</span>
      )}
      <span className="equipe-texto">
        <small>{pessoa.papel}</small>
        <strong>{pessoa.nome}</strong>
        <span className="equipe-arroba"><Instagram aria-hidden /> @{pessoa.arroba}</span>
      </span>
    </a>
  );
}

export default function CreditosEquipe() {
  return (
    <section className="equipe" aria-labelledby="equipe-titulo">
      <style>{css}</style>
      <p className="equipe-eyebrow">QUEM FAZ A R.U.A.</p>
      <h2 id="equipe-titulo">Criador e colaboradores</h2>
      <div className="equipe-grupo">
        <h3>Criador</h3>
        <Cartao pessoa={criador} destaque />
      </div>
      <div className="equipe-grupo">
        <h3>Colaboradores</h3>
        <div className="equipe-lista">
          {colaboradores.map((pessoa) => (
            <Cartao key={pessoa.arroba} pessoa={pessoa} />
          ))}
        </div>
      </div>
      <p className="equipe-nota">
        Projeto oficial:{" "}
        <a href="https://www.instagram.com/r.u.a.a.i/" target="_blank" rel="noreferrer">@r.u.a.a.i</a>
      </p>
    </section>
  );
}

const css = `
.equipe{max-width:980px;margin:28px auto;padding:22px;border:1px solid rgba(34,211,238,.35);background:linear-gradient(160deg,rgba(8,25,40,.96),rgba(4,12,22,.98));color:#e6f4f2;clip-path:polygon(0 0,calc(100% - 22px) 0,100% 22px,100% 100%,22px 100%,0 calc(100% - 22px))}
.equipe-eyebrow{letter-spacing:.22em;font-size:11px;font-weight:800;color:#22d3ee;margin:0 0 6px}
.equipe h2{margin:0 0 18px;font-size:clamp(22px,5vw,34px);text-transform:uppercase;font-style:italic;color:#a5f3fc;text-shadow:0 0 18px rgba(34,211,238,.45)}
.equipe-grupo{margin-top:16px}
.equipe-grupo h3{margin:0 0 10px;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#fb923c}
.equipe-lista{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}
.equipe-cartao{display:flex;align-items:center;gap:14px;padding:14px;text-decoration:none;color:inherit;border:1px solid rgba(34,211,238,.28);background:rgba(10,32,50,.82);clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px))}
.equipe-cartao:active,.equipe-cartao:focus-visible{outline:2px solid #22d3ee;outline-offset:2px}
.equipe-criador{border-color:rgba(251,146,60,.65);background:linear-gradient(120deg,rgba(251,146,60,.14),rgba(10,32,50,.9))}
.equipe-cartao img,.equipe-iniciais{width:64px;height:64px;flex:0 0 64px;border-radius:50%;object-fit:cover;border:2px solid #22d3ee}
.equipe-iniciais{display:grid;place-items:center;font-weight:900;letter-spacing:.08em;color:#082f3a;background:linear-gradient(140deg,#67e8f9,#fb923c)}
.equipe-texto{display:grid;gap:2px;min-width:0}
.equipe-texto small{letter-spacing:.16em;text-transform:uppercase;font-size:10px;color:#fb923c;font-weight:800}
.equipe-texto strong{font-size:19px;line-height:1.1}
.equipe-arroba{display:inline-flex;align-items:center;gap:6px;color:#67e8f9;font-weight:700;word-break:break-all}
.equipe-arroba svg{width:16px;height:16px;flex:0 0 16px}
.equipe-nota{margin:16px 0 0;color:#b9d8d5}
.equipe-nota a{color:#67e8f9;font-weight:800}
`;
