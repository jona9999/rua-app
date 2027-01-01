/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Apresentacao.tsx
 * O que é: Apresentação oficial do projeto, créditos Jon/@jonqls e @r.u.a.a.i, uso em escolas.
 * ✅ PODE ALTERAR textos mantendo créditos e honestidade (simulação rotulada).
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { Link } from "wouter";
import {
  ArrowLeft, BellRing, Bot, Building2, Camera, CheckCircle2, CloudRainWind,
  GraduationCap, HeartHandshake, Instagram, MapPin, MessageCircle, Mountain,
  CloudSun, Presentation, Radar, School, ShieldCheck, Siren, Sparkles, Sprout, Trophy,
  Users, Waves, Wind, Wrench, Zap,
} from "lucide-react";
import BottomNav from "@/components/BottomNav";

const INSTAGRAM_JON = "https://www.instagram.com/jonqls/";
const INSTAGRAM_RUA = "https://www.instagram.com/r.u.a.a.i/";

import Configuracoes from "@/components/Configuracoes";
import ApoiarCriador from "@/components/ApoiarCriador";
import CreditosEquipe from "@/components/CreditosEquipe";

export function Creditos({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "apr-credits apr-credits-compact" : "apr-credits"}>
      <span>Criado por Jon · Créditos</span>
      <a href={INSTAGRAM_JON} target="_blank" rel="noreferrer" aria-label="Instagram do Jon, @jonqls">
        <Instagram aria-hidden /> @jonqls
      </a>
      <a href={INSTAGRAM_RUA} target="_blank" rel="noreferrer" aria-label="Instagram da R.U.A., @r.u.a.a.i">
        <Instagram aria-hidden /> @r.u.a.a.i
      </a>
    </div>
  );
}

const problemas = [
  { icon: CloudRainWind, titulo: "Enchentes e deslizamentos", texto: "Chuva forte em área de risco vira tragédia quando o aviso chega tarde ou não chega." },
  { icon: Wind, titulo: "Ciclones e furacões", texto: "Ventos extremos e maré de tempestade exigem preparo antes, não reação depois." },
  { icon: Mountain, titulo: "Terremotos", texto: "Segundos fazem diferença. Informação rápida e rotas seguras salvam vidas." },
  { icon: Waves, titulo: "Maremotos e tsunamis", texto: "Comunidades costeiras precisam de alerta imediato e pontos de fuga conhecidos." },
  { icon: Wrench, titulo: "Infraestrutura precária", texto: "Buraco, poste caído, esgoto vazando, rua sem luz: o problema pequeno de hoje é o acidente de amanhã." },
  { icon: Radar, titulo: "Falta de informação local", texto: "O dado existe em algum órgão, mas não chega na linguagem e no bairro de quem precisa." },
];

const comoFunciona = [
  { icon: Camera, titulo: "1 · Registra", texto: "Morador ou aluno registra a ocorrência com foto e localização — sempre com consentimento, sem expor ninguém." },
  { icon: Bot, titulo: "2 · IA organiza", texto: "A inteligência artificial classifica, junta relatos repetidos e ajuda a priorizar o que é mais urgente." },
  { icon: MapPin, titulo: "3 · Mapa de risco", texto: "Cada ponto entra num mapa vivo da cidade: onde alaga, onde falta luz, onde o risco está crescendo." },
  { icon: Building2, titulo: "4 · Painel de ação", texto: "Escola, comunidade e gestão enxergam o mesmo painel e decidem juntos o que atacar primeiro." },
  { icon: CheckCircle2, titulo: "5 · Acompanha", texto: "O relato não some: dá pra acompanhar o andamento até a solução e cobrar com dado, não com achismo." },
];

const fasesEscola = [
  { fase: "Fase 1", titulo: "Piloto em 1 escola", texto: "Uma escola parceira, uma turma, um bairro. Testar pequeno, aprender rápido, ajustar com professores e alunos." },
  { fase: "Fase 2", titulo: "Oficinas", texto: "Robótica, programação e educação ambiental usando a própria cidade como laboratório: sensor de chuva, mapa do entorno, protótipos." },
  { fase: "Fase 3", titulo: "Alunos mapeando riscos", texto: "Com supervisão dos professores, os alunos levantam pontos de risco do entorno da escola e registram no app." },
  { fase: "Fase 4", titulo: "Painel do professor", texto: "O professor acompanha as missões, valida os registros e transforma o dado em aula: matemática, ciências, geografia e cidadania." },
  { fase: "Fase 5", titulo: "Desafios e feira de soluções", texto: "Missões gamificadas, ranking saudável entre turmas e uma feira onde os alunos apresentam soluções pra comunidade." },
  { fase: "Fase 6", titulo: "Rede de escolas", texto: "O piloto vira método: outras escolas entram, os mapas se conectam e a cidade inteira aprende a se cuidar." },
];

const roadmap = [
  { titulo: "Beta gratuito", texto: "App no ar com custo zero, testando com a comunidade." },
  { titulo: "Piloto escolar", texto: "Primeira escola, oficinas e mapeamento supervisionado." },
  { titulo: "Validação oficial", texto: "Conversar com Defesa Civil e órgãos competentes pra alinhar dados e protocolos." },
  { titulo: "Alertas no WhatsApp", texto: "Opt-in por bairro/cidade, com fontes oficiais validadas." },
  { titulo: "Guincho sob demanda", texto: "Depois de publicar: parceiros verificados, pagamento oficial e oficinas à escolha do usuário." },
  { titulo: "Expansão municipal", texto: "Rede de escolas e bairros conectados, cidade a cidade." },
];

export default function Apresentacao() {
  return (
    <div className="apr">
      <style>{css}</style>

      <header className="apr-topbar">
        <Link href="/" className="apr-back"><ArrowLeft aria-hidden /> Voltar ao app</Link>
        <span className="apr-topbar-title"><Presentation aria-hidden /> APRESENTAÇÃO</span>
        <Creditos compact />
      </header>

      {/* HERO */}
      <section className="apr-hero" aria-labelledby="apr-hero-title">
        <div className="apr-orbit" aria-hidden>
          <div className="apr-globe">
            <span className="apr-ring r1" /><span className="apr-ring r2" /><span className="apr-ring r3" />
            <span className="apr-dot d1" /><span className="apr-dot d2" /><span className="apr-dot d3" />
            <span className="apr-core">R.U.A.</span>
          </div>
        </div>
        <p className="apr-eyebrow">REDE URBANA DE AÇÃO</p>
        <h1 id="apr-hero-title">Tecnologia, educação e comunidade para proteger cidades — e o planeta.</h1>
        <p className="apr-lead">
          A R.U.A. transforma o celular de cada morador e de cada aluno num sensor da cidade:
          registra o problema, organiza com inteligência artificial, mostra no mapa e ajuda a
          alertar antes que o desastre aconteça.
        </p>
        <div className="apr-hero-cta">
          <a className="apr-btn apr-btn-primary" href="#escolas">Ver o plano nas escolas</a>
          <a className="apr-btn" href="#alertas">Como serão os alertas</a>
        </div>
        <Creditos />
      </section>

      <CreditosEquipe />

      {/* PROBLEMA */}
      <section className="apr-section" aria-labelledby="apr-problema">
        <p className="apr-eyebrow">O PROBLEMA</p>
        <h2 id="apr-problema">O desastre avisa. A gente é que não escuta a tempo.</h2>
        <div className="apr-grid">
          {problemas.map(({ icon: Icon, titulo, texto }) => (
            <article className="apr-card" key={titulo}>
              <Icon aria-hidden />
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </article>
          ))}
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section className="apr-section" aria-labelledby="apr-como">
        <p className="apr-eyebrow">COMO FUNCIONA</p>
        <h2 id="apr-como">Do relato na rua até a solução acompanhada</h2>
        <div className="apr-steps">
          {comoFunciona.map(({ icon: Icon, titulo, texto }) => (
            <article className="apr-step" key={titulo}>
              <span className="apr-step-icon"><Icon aria-hidden /></span>
              <div><h3>{titulo}</h3><p>{texto}</p></div>
            </article>
          ))}
        </div>
      </section>

      {/* ALERTAS */}
      <section className="apr-section" id="alertas" aria-labelledby="apr-alertas">
        <p className="apr-eyebrow">ALERTAS · PROPOSTA</p>
        <h2 id="apr-alertas">Alerta no site e no WhatsApp, direto pra quem está na área de risco</h2>
        <p className="apr-lead">
          A proposta é enviar alertas com <strong>opt-in</strong> (só recebe quem pedir), segmentados por
          bairro e cidade, a partir de <strong>fontes oficiais e validação</strong> — Defesa Civil, INMET e
          órgãos competentes. A R.U.A. <strong>complementa</strong> os alertas oficiais de emergência, nunca substitui.
        </p>
        <div className="apr-alerts">
          <div className="apr-phone" role="img" aria-label="Exemplo simulado de alerta no WhatsApp">
            <div className="apr-phone-head"><MessageCircle aria-hidden /> WhatsApp · R.U.A. Alertas</div>
            <div className="apr-bubble">
              <span className="apr-sim">EXEMPLO SIMULADO</span>
              <p>⚠️ <strong>Chuva forte prevista</strong> para o seu bairro nas próximas 3h, segundo fonte oficial.
              Evite áreas de alagamento e encostas. Emergência: Defesa Civil 199 · Bombeiros 193.</p>
            </div>
            <div className="apr-bubble apr-bubble-soft">
              <span className="apr-sim">EXEMPLO SIMULADO</span>
              <p>🌊 <strong>Aviso costeiro</strong> para a sua cidade. Siga as orientações oficiais e conheça o ponto de fuga mais próximo.</p>
            </div>
          </div>
          <p className="apr-lead">🌱 <strong>Agro:</strong> aba que cruza a localização da pessoa com temperatura e previsão de chuva (Open-Meteo, até 16 dias) e o histórico climático do local pra dizer, cultura por cultura (milho, feijão, mandioca, café, banana, palma…), se é hora de plantar — selo PLANTAR AGORA / ESPERAR CHUVA / FORA DE ÉPOCA com os motivos e calendário anual. Orientação, não garantia de colheita.</p>
        <ul className="apr-list">
            <li><BellRing aria-hidden /> <span><strong>No site/app:</strong> banner e notificação pra quem está na região afetada.</span></li>
            <li><MessageCircle aria-hidden /> <span><strong>No WhatsApp:</strong> mensagem curta e clara, só pra quem optou por receber, por bairro/cidade.</span></li>
            <li><ShieldCheck aria-hidden /> <span><strong>Com validação:</strong> nada de boato — alerta só sai com fonte oficial conferida.</span></li>
            <li><Zap aria-hidden /> <span><strong>Roadmap honesto:</strong> alertas de WhatsApp ainda não estão ativos; dependem da API oficial do WhatsApp, que tem custo e regras de conformidade — é uma etapa planejada, não uma promessa vazia.</span></li>
          </ul>
        </div>
      </section>

      {/* GLOBO VIVO */}
      <section className="apr-section" id="globo" aria-labelledby="apr-globo">
        <p className="apr-eyebrow">GLOBO VIVO DA R.U.A. · CONCEITO</p>
        <h2 id="apr-globo">Ver o risco se formando no planeta — e o que ele significa na sua rua</h2>
        <p className="apr-lead">
          Já existe globo animado do planeta, e ele é lindo: o <strong>earth.nullschool.net</strong> mostra ventos e
          ondas com modelo atualizado a cada ~3h e correntes oceânicas/temperatura do mar diariamente; o
          <strong> Windy</strong> junta vento, ondas, temperatura, radar, satélite e rastreador de furacões; o
          <strong> Zoom Earth</strong> mostra imagem de satélite atualizada a cada ~10 minutos. No Brasil, o
          <strong> SOS Chuva (INPE/CPTEC)</strong> já combina radar, satélite GOES-19, relatos da população,
          previsão de tempestade de 20 minutos e probabilidade de raios de 60 minutos.
        </p>

        <div className="apr-globo-mock" role="img" aria-label="Conceito visual do Globo vivo da R.U.A. com camadas de vento, correntes oceânicas, calor, frentes frias e tempestades">
          <span className="apr-sim">CONCEITO VISUAL</span>
          <div className="apr-globo-stage">
            <div className="apr-globe apr-globe-mock">
              <span className="apr-ring r1" /><span className="apr-ring r2" /><span className="apr-ring r3" />
              <span className="apr-flow f1" /><span className="apr-flow f2" /><span className="apr-flow f3" />
              <span className="apr-dot d1" /><span className="apr-dot d2" /><span className="apr-dot d3" />
              <span className="apr-core">🌎</span>
            </div>
            <div className="apr-globo-side">
              <p className="apr-zoom">Planeta → Brasil → Cidade → <strong>Bairro / Escola</strong></p>
              <div className="apr-layers">
                <span className="on">💨 Ventos</span><span className="on">🌊 Correntes oceânicas</span>
                <span>🔥 Ondas de calor</span><span>🥶 Frentes frias</span><span className="on">⛈️ Tempestades</span>
              </div>
              <p className="apr-source">
                Fonte: modelo/dado aberto · <strong>atualizado às --:--</strong> · confiança: média
                <br />Sem carimbo de horário, não chamamos de “ao vivo”.
              </p>
            </div>
          </div>
        </div>

        <ul className="apr-list" style={{ marginTop: 22 }}>
          <li><Radar aria-hidden /> <span><strong>Honestidade primeiro:</strong> a animação do globo geralmente é <strong>previsão de modelo</strong>, não câmera ao vivo. Satélite é quase em tempo real, com minutos de atraso. Pra tempestade local, o mais rápido é <strong>radar + nowcasting</strong> (previsão de minutos).</span></li>
          <li><Zap aria-hidden /> <span><strong>Alerta rápido não vem do globo sozinho:</strong> vem de combinar satélite + radar + sensores de chuva/rio + relatos da comunidade + validação oficial — e só então distribuir por WhatsApp e site, sem esperar o desastre acontecer.</span></li>
          <li><Sparkles aria-hidden /> <span><strong>Onde a R.U.A. entra:</strong> o globo global vira ferramenta de educação e contexto; ao dar zoom até o bairro e a escola, entram as camadas locais de risco e o alerta em linguagem simples — “o que está vindo” vira “o que eu faço agora”. Cada camada mostra <strong>fonte, “atualizado às” e nível de confiança</strong>, pra nunca fingir um “ao vivo” que não existe. O protótipo atual já exibe globo com grade global de clima e perigos de fontes abertas; correntes oceânicas e as demais camadas são a evolução planejada.</span></li>
        </ul>
      </section>

      {/* ARQUITETURA TÉCNICA / CALIBRAÇÃO */}
      <section className="apr-section" id="tecnica" aria-labelledby="apr-tecnica">
        <p className="apr-eyebrow">ARQUITETURA TÉCNICA · CALIBRAÇÃO</p>
        <h2 id="apr-tecnica">“Tempo real” com cadência declarada — sem maquiagem</h2>
        <p className="apr-lead">
          Revisamos o código do protótipo. Ele <strong>não roda um solver próprio de Navier-Stokes</strong> e
          <strong> não tem integração com MiroFish</strong> — e a apresentação não vai fingir que tem. O que existe
          hoje é consumo inteligente de modelos e fontes abertas, com cache e cadência conhecidos:
        </p>
        <div className="apr-tech">
          <div className="apr-tech-row apr-tech-head"><span>Camada</span><span>Fonte</span><span>Cadência / cache</span><span>Tipo</span></div>
          <div className="apr-tech-row"><span>Globo e grade global</span><span>NOAA GFS via Open-Meteo, grade de 10° (576 pontos)</span><span>cache de 6h</span><span>Modelo</span></div>
          <div className="apr-tech-row"><span>Perigos globais</span><span>GDACS + NOAA NHC (tempestades, trilhas e cones)</span><span>cache de 10 min</span><span>Evento oficial</span></div>
          <div className="apr-tech-row"><span>Clima local</span><span>Open-Meteo (atual + previsão diária)</span><span>polling/cache de 30 min</span><span>Modelo + heurística de alerta</span></div>
          <div className="apr-tech-row"><span>ENSO / tendência climática</span><span>NOAA CPC · Open-Meteo sazonal</span><span>cache de 6h / 12h</span><span>Modelo</span></div>
          <div className="apr-tech-row"><span>Correntes oceânicas / marés</span><span>— ainda sem fonte</span><span>—</span><span>Roadmap (a própria UI avisa: “sem dado”)</span></div>
        </div>
        <ul className="apr-list" style={{ marginTop: 22 }}>
          <li><Wind aria-hidden /> <span><strong>Navier-Stokes, do jeito certo:</strong> quem resolve as equações primitivas da atmosfera — derivadas da dinâmica dos fluidos e da termodinâmica, com assimilação de dados — é o modelo numérico lá em cima (o GFS da NOAA). A R.U.A. consome essa saída já calibrada; os arcos de vento no globo são projeções simples de direção/comprimento, não simulação de fluido nem advecção de partículas. Uma visualização local simplificada pode ser ótima pra ensinar física na escola, mas <strong>não é previsão nem base de alerta</strong>.</span></li>
          <li><Users aria-hidden /> <span><strong>MiroFish, no lugar certo:</strong> é simulação social multiagente (GraphRAG + agentes de LLM/OASIS) — serve pra testar como comunidade e escola reagem: comunicação de evacuação, boato vs. alerta, adesão ao aviso. <strong>Não é modelo físico de clima/oceano e não decide alerta de desastre.</strong> Se entrar, é como simulador de resposta social, avaliando licença AGPL-3.0 e custo de chaves de LLM/Zep.</span></li>
          <li><Radar aria-hidden /> <span><strong>Roadmap técnico:</strong> grade regional mais fina com passos horários, satélite + radar com nowcasting, camadas marinhas (correntes/ondas/temperatura do mar), sensores locais de chuva/rio nas escolas, alertas oficiais integrados — e MiroFish só pra simular resposta social. Cada camada exibindo fonte, resolução, “atualizado às” e confiança.</span></li>
        </ul>
      </section>

      {/* ELEMENTOS / ANIMAÇÕES */}
      <section className="apr-section" id="elementos" aria-labelledby="apr-elementos">
        <p className="apr-eyebrow">ELEMENTOS DO PLANETA · ANIMAÇÕES</p>
        <h2 id="apr-elementos">Mar, vento, tempestade e gravidade: o que já anima e o que vem</h2>
        <p className="apr-lead">
          Sendo direto: hoje o globo mostra <strong>setas de vento com playback diário</strong> (Agora/+24/+48/+72h)
          e <strong>pontos</strong> de calor, ar frio e tempestade — não é animação de fluido contínua.
          <strong> Mar ainda não anima</strong> (sem correntes/ondas/marés no dado atual) e
          <strong> não existe camada de “atividade gravitacional”</strong> no protótipo. O desenho pra chegar lá:
        </p>
        <div className="apr-tech">
          <div className="apr-tech-row apr-tech-head"><span>Elemento</span><span>Animação planejada</span><span>Fonte / cadência</span><span>Status</span></div>
          {[
            ["💨 Vento", "Partículas advectadas pelo campo de vento (fluxo contínuo)", "GFS/Open-Meteo · grade 10° · passo diário", "✅ Implementado (modelo)"],
            ["🌊 Mar: ondas e temperatura", "Partículas seguindo direção/altura de onda + SST", "Open-Meteo Marine · cache 1h", "✅ Ondas/SST reais · correntes = roadmap (sem fonte aberta)"],
            ["⛈️ Tempestades", "Células pulsantes + trilhas e cones de incerteza", "GDACS/NHC 10 min + CAPE/GFS", "✅ Pulsos implementados · radar = roadmap"],
            ["🔥🥶 Calor e frentes frias", "Domos de calor pulsantes + linha de frente fria animada", "GFS/Open-Meteo · grade 10°", "✅ Implementado como estimativa do modelo (não carta oficial)"],
            ["🌕 Marés (gravidade Lua/Sol)", "Fase da maré subindo/descendo por porto e praia", "Modelo harmônico de marés · previsão", "🔴 Roadmap — é gravidade de verdade, previsível"],
            ["🌍 Gravidade/geóide", "Mapa estático de anomalia e variação de massa (contexto educativo)", "GRACE/geóide · meses/anos", "🔴 Roadmap educativo — não é “tempo real”"],
            ["📳 Sismos e vulcões", "Pulso no epicentro com magnitude e profundidade", "USGS/GDACS · minutos", "🟡 Eventos GDACS hoje; pulso sísmico = roadmap"],
          ].map(([el, anim, fonte, status]) => (
            <div className="apr-tech-row" key={el}><span>{el}</span><span>{anim}</span><span>{fonte}</span><span>{status}</span></div>
          ))}
        </div>
        <p className="apr-lead" style={{ marginTop: 18 }}>
          Importante: <strong>não existe previsão de terremoto</strong> nem “anomalia gravitacional em tempo real”
          que antecipe desastre — quem prometer isso está vendendo fumaça. Gravidade entra de verdade nas
          <strong> marés</strong> (Lua e Sol puxando o oceano, com modelo harmônico bem previsível) e como contexto
          educativo de geóide/massa. Cada camada nova só entra com fonte, cadência, “atualizado às” e confiança na tela.
        </p>
      </section>

      {/* ESCOLAS */}
      <section className="apr-section" id="escolas" aria-labelledby="apr-escolas">
        <p className="apr-eyebrow">IMPLEMENTAÇÃO NAS ESCOLAS</p>
        <h2 id="apr-escolas"><School aria-hidden className="apr-h2-icon" /> A cidade como sala de aula</h2>
        <p className="apr-lead">
          Em vez de só falar de tecnologia, o aluno usa tecnologia pra cuidar do lugar onde vive:
          aprende robótica e programação, entende o meio ambiente e entrega um mapa de riscos real pra comunidade.
        </p>
        <div className="apr-phases">
          {fasesEscola.map(({ fase, titulo, texto }) => (
            <article className="apr-phase" key={fase}>
              <span className="apr-phase-tag">{fase}</span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </article>
          ))}
        </div>
        <div className="apr-safety">
          <ShieldCheck aria-hidden />
          <p>
            <strong>Segurança dos alunos em primeiro lugar:</strong> uso sempre supervisionado por professores,
            sem localização precisa de estudante exposta publicamente, com consentimento e permissões da escola
            e dos responsáveis. O foco é o ponto de risco do bairro — nunca a criança.
          </p>
        </div>
      </section>

      {/* IMPACTO */}
      <section className="apr-section" aria-labelledby="apr-impacto">
        <p className="apr-eyebrow">IMPACTO</p>
        <h2 id="apr-impacto">Salvar e melhorar as cidades, ajudando o planeta</h2>
        <div className="apr-grid apr-grid-3">
          <article className="apr-card"><HeartHandshake aria-hidden /><h3>Bairros melhores</h3><p>Problema registrado e acompanhado vira problema resolvido — rua, luz, drenagem, segurança.</p></article>
          <article className="apr-card"><Building2 aria-hidden /><h3>Decisão com dado</h3><p>Prefeitura e Defesa Civil enxergam onde o risco concentra e priorizam obra e prevenção com evidência.</p></article>
          <article className="apr-card"><Sprout aria-hidden /><h3>Planeta cuidado</h3><p>Educação ambiental na prática: menos desastre, menos desperdício, mais resiliência climática local.</p></article>
          <article className="apr-card"><GraduationCap aria-hidden /><h3>Aluno protagonista</h3><p>Robótica, código e ciência aplicados num problema real do próprio bairro.</p></article>
          <article className="apr-card"><Users aria-hidden /><h3>Comunidade unida</h3><p>Morador, escola e gestão olhando pro mesmo mapa, falando a mesma língua.</p></article>
          <article className="apr-card"><Trophy aria-hidden /><h3>Prevenção que aparece</h3><p>Ranking de bairros e turmas que mais cuidam da cidade — competição do bem.</p></article>
        </div>
      </section>

      {/* JÁ EXISTE / ONDE A R.U.A. ENTRA */}
      <section className="apr-section" aria-labelledby="apr-existe">
        <p className="apr-eyebrow">JÁ EXISTE / ONDE A R.U.A. ENTRA</p>
        <h2 id="apr-existe">Não estamos inventando a roda. Estamos conectando as peças.</h2>
        <p className="apr-lead">
          O Brasil já tem sistemas oficiais e iniciativas importantes — e a R.U.A. não substitui nenhum deles.
          A proposta é <strong>complementar e integrar</strong>: traduzir o alerta oficial em ação local e formar,
          nas escolas, a geração que cuida da própria cidade. No Brasil, o foco prático é
          <strong> enchente, deslizamento, tempestade, seca e calor extremo</strong>; furacões, terremotos e
          tsunamis entram como monitoramento global, contexto educativo e alerta de fonte oficial.
        </p>
        <div className="apr-grid">
          <article className="apr-card">
            <Siren aria-hidden />
            <h3>Defesa Civil já alerta</h3>
            <p>O Defesa Civil Alerta usa cell broadcast e complementa SMS, WhatsApp, Telegram, TV e Google Public Alerts. É o canal oficial — a R.U.A. ajuda a comunidade a entender e agir a partir dele.</p>
          </article>
          <article className="apr-card">
            <CloudSun aria-hidden />
            <h3>INMET e Cemaden monitoram</h3>
            <p>INMET e Cemaden acompanham clima e risco de desastres. O Cemaden Educação já testou o “Dados à Prova d’Água”, com escolas e comunidades monitorando enchentes com pluviômetros de garrafa PET e aplicativo — prova de que aluno monitorando o bairro funciona.</p>
          </article>
          <article className="apr-card">
            <Building2 aria-hidden />
            <h3>Colab já recebe relatos</h3>
            <p>O Colab já permite ao cidadão reportar problemas da cidade para prefeituras parceiras. Ou seja: relatar pelo celular não é novidade — e tudo bem.</p>
          </article>
          <article className="apr-card apr-card-destaque">
            <Sparkles aria-hidden />
            <h3>Onde a R.U.A. entra</h3>
            <p>Uma plataforma local, centrada na escola, que junta tudo num lugar só: educação em robótica e programação, relatos de infraestrutura e vulnerabilidade, mapa de risco do bairro, alerta oficial traduzido em ação local e acompanhamento da solução. Não é “a primeira do Brasil” — é a peça que conecta escola, comunidade e gestão na mesma rua.</p>
          </article>
        </div>
      </section>

      {/* GUINCHO (CONCEITO) */}
      <section className="apr-section" id="guincho" aria-labelledby="apr-guincho">
        <p className="apr-eyebrow">NOVO MÓDULO · IDEIA</p>
        <h2 id="apr-guincho">🚚 Guincho sob demanda: quebrou, chamou, acompanhou</h2>
        <p className="apr-lead">
          Uma ideia pra depois que o app estiver publicado: um “Uber do guincho” dentro da R.U.A. A pessoa pede o
          reboque, informa onde o carro está, <strong>escolhe a oficina de destino</strong>, vê o orçamento fechado
          pela distância, paga a viagem no app e acompanha o guincho até a entrega. Hoje é só
          <strong> protótipo visual</strong> — sem pagamento real, sem despacho, sem motorista online e sem destino
          padrão pra oficina de ninguém. Se no futuro a oficina do criador do app participar, isso será avisado
          com transparência, e a escolha continua sendo do usuário. Antes de lançar: prestadores verificados,
          cancelamento com regra clara, seguro/responsabilidade e provedor de pagamento oficial.
        </p>
        <div className="apr-hero-cta" style={{ justifyContent: "flex-start" }}>
          <Link className="apr-btn apr-btn-primary" href="/guincho">Ver protótipo do guincho</Link>
        </div>
      </section>

      {/* FEED + MEMÓRIA */}
      <section className="apr-section" id="feed" aria-labelledby="apr-feed">
        <p className="apr-eyebrow">FEED ORGANIZADO + MEMÓRIA</p>
        <h2 id="apr-feed">Cada alerta no seu lugar — e o app lembra do que importa pra você</h2>
        <p className="apr-lead">
          O feed agora é separado em abas com contagem: <strong>Infraestrutura</strong> (denúncias),
          <strong> Desastres naturais</strong> (GDACS/NHC e fontes oficiais), <strong>Clima</strong> (Open-Meteo/GFS),
          <strong> Política</strong> e <strong>Comunidade</strong> — sem misturar. Política não é inventada: notícia
          geral só entra ali se mencionar governo/prefeitura/câmara, rotulada como notícia externa; a fonte
          planejada é oficial e apartidária (prefeitura, câmara, Diário Oficial, gov.br), com link, data e opt-in.
          Cada card mostra categoria, severidade, fonte, horário, local/distância, confiança e validade;
          expirados somem sozinhos e a ordem é crítico/perto primeiro.
        </p>
        <ul className="apr-list">
          <li><MapPin aria-hidden /> <span><strong>Opções por localização:</strong> alcance perto de mim (raio), bairro, cidade, estado, Brasil ou mundo; severidade mínima; seguir/silenciar categoria; canal app/site e WhatsApp futuro com opt-in; horário de silêncio. Geolocalização só com ação e consentimento da pessoa.</span></li>
          <li><Bot aria-hidden /> <span><strong>Memória da R.U.A. (local-first):</strong> lembra categorias seguidas, alcance/raio, lugares salvos por rótulo (casa/escola/trabalho em nível de bairro/cidade), alertas salvos/lidos/dispensados e preferências — tudo <strong>só neste aparelho</strong>, com botões de ver, pausar, exportar e apagar. Localização precisa nunca é guardada; pra menores, uso supervisionado. A memória personaliza a ordem e explica o porquê (“porque você segue Clima em Souto Soares”), mas <strong>nunca esconde alerta oficial crítico</strong>.</span></li>
        </ul>
        <div className="apr-hero-cta" style={{ justifyContent: "flex-start", marginTop: 20 }}>
          <Link className="apr-btn apr-btn-primary" href="/feed">Abrir o feed organizado</Link>
        </div>
      </section>

      {/* IDENTIDADE VISUAL */}
      <section className="apr-section" id="visual" aria-labelledby="apr-visual">
        <p className="apr-eyebrow">IDENTIDADE VISUAL</p>
        <h2 id="apr-visual">LED, vidro e planeta vivo</h2>
        <p className="apr-lead">
          Tipografia de produto: <strong>Inter</strong> variável em tudo — títulos, texto e logo, com tracking apertado e hierarquia clara — e <strong>JetBrains Mono</strong> só nos dados. Sem fonte decorativa. O <strong>horário é configurável pela pessoa</strong>: manual (fusos do Brasil, padrão Bahia) ou automático do aparelho, 24h/12h, valendo pro globo, feed, clima, mar e Jarvis; UTC só como detalhe técnico do modelo. Design system mobile-first: navegação com 4 destinos + ação central de denunciar, superfícies com hairline, raios consistentes e brilho contido. Cards com profundidade 3D (inclinação suave no hover), badges extrudados e globo com halo luminoso. A cara da R.U.A. é um painel de missão noturno: painéis de <strong>vidro transparente</strong> com blur,
          bordas em <strong>neon</strong>, LEDs de status pulsando, fundo aurora e o globo com atmosfera luminosa.
          Cada categoria tem sua cor de LED — infraestrutura âmbar, desastre vermelho/laranja, clima azul/ciano,
          política violeta, comunidade verde-azulado — sempre acompanhada de texto, porque brilho sozinho não
          pode ser o único sinal de gravidade. O brilho é dosado pra não pesar em celular simples e respeita
          <strong> prefers-reduced-motion</strong> de quem prefere menos animação.
        </p>
      </section>

      {/* CONFIGURAÇÕES / PRÉVIA */}
      <section className="apr-section" id="configuracoes" aria-labelledby="apr-config">
        <p className="apr-eyebrow">DO SEU JEITO</p>
        <h2 id="apr-config">Horário e fonte, quem manda é você</h2>
        <p className="apr-lead">
          Teste aqui mesmo: mude o fuso, a fonte dos títulos ou a <strong>qualidade gráfica</strong> (Eco leve / Equilibrado / Ultra bonito / Automático pelo aparelho) e veja o app inteiro responder na hora.
          Fica salvo no aparelho, na Memória da R.U.A.
        </p>
        <Configuracoes />
      </section>

      <ApoiarCriador />

      {/* JARVIS */}
      <section className="apr-section" id="jarvis" aria-labelledby="apr-jarvis">
        <p className="apr-eyebrow">JARVIS · IA INTERNA</p>
        <h2 id="apr-jarvis">“Jarvis, o que está acontecendo?”</h2>
        <p className="apr-lead">
          O assistente interno lê as fontes reais do app — feed, denúncias, clima, mar e eventos oficiais — e
          responde <strong>do mais crítico ao menos grave</strong>, com local, categoria, severidade, fonte,
          horário no fuso da Bahia e ação recomendada. Nada é inventado: exemplo/seed vem rotulado, e se não
          houver crítico, ele diz isso claramente. Dá pra seguir perguntando (“só desastres”, “clima e mar”,
          “perto de Souto Soares”, “mostra no globo” — e o globo voa até o sinal).
        </p>
        <ul className="apr-list">
          <li><Bot aria-hidden /> <span><strong>Voz:</strong> fala com as vozes do próprio aparelho, tom mais grave e ritmo calmo, <strong>inspirado no estilo JARVIS</strong> — sem clonar a voz de ator nenhum. Escolhe voz, velocidade, tom e tratamento (“senhor” opcional).</span></li>
          <li><MessageCircle aria-hidden /> <span><strong>Microfone:</strong> só liga no toque, com fallback pra texto; dependendo do navegador, o áudio pode ser processado pelo serviço de voz dele. Sem suporte, tudo funciona digitando.</span></li>
          <li><ShieldCheck aria-hidden /> <span><strong>Memória com respeito:</strong> prioriza categorias/locais que você segue, explica o porquê e nunca esconde alerta oficial crítico.</span></li>
        </ul>
      </section>

      {/* CHECKLIST */}
      <section className="apr-section" aria-labelledby="apr-checklist">
        <p className="apr-eyebrow">CHECKLIST DO PROJETO</p>
        <h2 id="apr-checklist">Tudo que foi pedido — o que já está no app e o que é roadmap</h2>
        <div className="apr-tech">
          <div className="apr-tech-row apr-tech-head"><span>Pedido</span><span>Status</span><span>Onde está</span><span>Observação</span></div>
          {[
            ["Créditos @jonqls e @r.u.a.a.i", "✅ No app", "Topo, hero, CTA e rodapé desta apresentação", "Links pro Instagram"],
            ["Apresentação futurista dentro do app", "✅ No app", "Rota /apresentacao + menu inferior", "Responsiva, sem imagem externa"],
            ["Plano de implementação nas escolas", "✅ Apresentado", "Seção Escolas (6 fases)", "Piloto real é roadmap"],
            ["Salvar/melhorar cidades e ajudar o planeta", "✅ Apresentado", "Seções Problema, Como funciona e Impacto", "Proposta do projeto"],
            ["Alertas site/WhatsApp de desastres", "🟡 Conceito", "Seção Alertas, exemplos simulados", "WhatsApp ainda não ativo; fontes oficiais"],
            ["Globo dos fluxos do planeta", "🟡 Parcial + conceito", "Globo Cesium/GFS/GDACS/NHC + mock de camadas", "Correntes oceânicas são roadmap"],
            ["Mapeamento “tempo real” calibrado", "✅ Auditado", "Seção Arquitetura técnica", "Fonte, resolução, cache e cadência declarados"],
            ["Navier-Stokes", "🟡 Explicado", "Seção Arquitetura técnica", "Modelo físico é do GFS/NOAA; sem solver local neste zip"],
            ["MiroFish", "🟡 Roadmap", "Seção Arquitetura técnica", "Simulação social futura; não decide alerta"],
            ["Guincho sob demanda", "🟡 Protótipo", "Rota /guincho (em breve/conceito)", "Sem pagamento/despacho real por enquanto"],
            ["Feed por categorias + localização", "✅ No app", "Rota /feed com abas e contagens", "Política sem fonte oficial ainda: estado vazio honesto"],
            ["Memória da R.U.A.", "✅ No app", "Painel Memória no /feed (localStorage)", "Local-first, pausável, exportável, apagável"],
            ["Visual LED/vidro/brilho", "✅ No app", "Home, feed, apresentação, navegação", "Blur dosado + reduced-motion"],
            ["Correções (globo claro, foco BA, Jarvis, socket duplicado)", "✅ Feitas", "Home/Comunidade", "Auth insegura segue como roadmap crítico"],
            ["JARVIS conversacional + briefing por gravidade", "✅ No app", "Painel JARVIS (texto, voz e microfone)", "Voz do aparelho inspirada no estilo, sem clonar ator"],
            ["Horário local (Bahia) em tudo", "✅ No app", "Globo, feed, Jarvis, mar", "UTC só como detalhe técnico"],
            ["Perfil + postagem foto/vídeo", "✅ No app", "/perfil e botão +", "Auth scrypt + sessão httpOnly"],
            ["Moderação e diretrizes", "✅ No app", "Revisão, borrão, strikes", "IA de visão externa é etapa de produção"],
          ].map(([pedido, status, onde, obs]) => (
            <div className="apr-tech-row" key={pedido}><span>{pedido}</span><span>{status}</span><span>{onde}</span><span>{obs}</span></div>
          ))}
        </div>
      </section>

      {/* ROADMAP + CTA */}
      <section className="apr-section" aria-labelledby="apr-roadmap">
        <p className="apr-eyebrow">ROADMAP</p>
        <h2 id="apr-roadmap">Do beta gratuito à cidade inteira</h2>
        <ol className="apr-roadmap">
          {roadmap.map(({ titulo, texto }, i) => (
            <li key={titulo}><span>{i + 1}</span><div><h3>{titulo}</h3><p>{texto}</p></div></li>
          ))}
        </ol>
        <div className="apr-final">
          <Sparkles aria-hidden />
          <h2>A cidade do futuro se constrói na rua de hoje.</h2>
          <p>Acompanhe a construção da R.U.A. e faça parte desde o começo:</p>
          <div className="apr-hero-cta">
            <a className="apr-btn apr-btn-primary" href={INSTAGRAM_RUA} target="_blank" rel="noreferrer">
              <Instagram aria-hidden /> Seguir @r.u.a.a.i
            </a>
            <a className="apr-btn" href={INSTAGRAM_JON} target="_blank" rel="noreferrer">
              <Instagram aria-hidden /> Seguir @jonqls
            </a>
          </div>
        </div>
      </section>

      <footer className="apr-footer">
        <p>© 2026 Jon (@jonqls) — criador da R.U.A. — Rede Urbana de Ação (@r.u.a.a.i). Todos os direitos reservados. Fontes de dados e bibliotecas de terceiros mantêm seus créditos (NOAA, GDACS, USGS, Open-Meteo, Esri, OpenStreetMap). Apresentação conceitual do projeto. Alertas oficiais de emergência: Defesa Civil 199 · Bombeiros 193 · SAMU 192.</p>
        <Creditos />
      </footer>

      <BottomNav />
    </div>
  );
}

const css = `
.apr{min-height:100vh;background:radial-gradient(1000px 500px at 50% -10%,rgba(45,212,191,.16),transparent 60%),radial-gradient(800px 400px at 90% 30%,rgba(34,211,238,.10),transparent 60%),#06121a;color:#e6f4f2;font-family:'Inter',system-ui,sans-serif;padding:0 20px 110px}
.apr *{box-sizing:border-box}
.apr-topbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 4px;background:rgba(6,18,26,.86);backdrop-filter:blur(10px);border-bottom:1px solid rgba(94,185,183,.18)}
.apr-back{display:inline-flex;align-items:center;gap:6px;color:#9be9db;text-decoration:none;font-size:13px;font-weight:600}
.apr-back svg{width:16px;height:16px}
.apr-topbar-title{display:inline-flex;align-items:center;gap:8px;letter-spacing:.18em;font-size:11px;color:#5eb9b7;font-weight:800}
.apr-topbar-title svg{width:16px;height:16px}
.apr-credits{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center}
.apr-credits span{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#6e999d}
.apr-credits a{display:inline-flex;align-items:center;gap:6px;color:#dff9f7;text-decoration:none;font-weight:700;font-size:13px;border:1px solid rgba(78,184,174,.45);border-radius:999px;padding:6px 12px;background:rgba(16,59,61,.5);transition:transform .15s,border-color .15s}
.apr-credits a:hover,.apr-credits a:focus-visible{border-color:#2dd4bf;transform:translateY(-1px)}
.apr-credits a svg{width:15px;height:15px;color:#2dd4bf}
.apr-credits-compact span{display:none}
.apr-credits-compact a{padding:4px 9px;font-size:11px}
.apr-hero{max-width:880px;margin:0 auto;text-align:center;padding:56px 0 40px}
.apr-orbit{display:grid;place-items:center;margin-bottom:28px}
.apr-globe{position:relative;width:190px;height:190px;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(45,212,191,.5),rgba(8,47,58,.9) 62%);border:1px solid rgba(94,234,212,.55);box-shadow:0 0 60px rgba(45,212,191,.35),inset 0 0 40px rgba(34,211,238,.25);display:grid;place-items:center}
.apr-core{font-weight:900;letter-spacing:.14em;font-size:22px;color:#ecfeff;text-shadow:0 0 18px rgba(45,212,191,.9)}
.apr-ring{position:absolute;inset:-18px;border:1px dashed rgba(94,234,212,.4);border-radius:50%;animation:apr-spin 26s linear infinite}
.apr-ring.r2{inset:-38px;animation-duration:40s;animation-direction:reverse;border-color:rgba(34,211,238,.28)}
.apr-ring.r3{inset:14px;border-style:solid;border-color:rgba(94,234,212,.18);animation-duration:18s}
.apr-dot{position:absolute;width:9px;height:9px;border-radius:50%;background:#2dd4bf;box-shadow:0 0 14px #2dd4bf}
.apr-dot.d1{top:16px;left:34px}.apr-dot.d2{bottom:26px;right:22px;background:#fbbf24;box-shadow:0 0 14px #fbbf24}.apr-dot.d3{top:52%;left:-6px;background:#22d3ee;box-shadow:0 0 14px #22d3ee}
@keyframes apr-spin{to{transform:rotate(360deg)}}
.apr-eyebrow{letter-spacing:.22em;font-size:11px;font-weight:800;color:#2dd4bf;margin:0 0 12px}
.apr-hero h1{font-size:clamp(30px,6vw,52px);line-height:1.08;margin:0 0 18px;color:#f0fdfa}
.apr-lead{font-size:clamp(15px,2.4vw,18px);line-height:1.65;color:#b9d8d5;max-width:720px;margin:0 auto 26px}
.apr-hero-cta{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-bottom:26px}
.apr-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;border:1px solid rgba(94,234,212,.5);color:#dff9f7;text-decoration:none;font-weight:700;font-size:14px;background:rgba(16,59,61,.45)}
.apr-btn svg{width:16px;height:16px}
.apr-btn-primary{background:linear-gradient(90deg,#0d9488,#0891b2);border-color:transparent;box-shadow:0 8px 30px rgba(13,148,136,.45)}
.apr-section{max-width:980px;margin:0 auto;padding:52px 0 8px}
.apr-section h2{font-size:clamp(24px,4.4vw,36px);line-height:1.15;margin:0 0 22px;color:#f0fdfa;display:flex;align-items:center;gap:12px}
.apr-h2-icon{width:30px;height:30px;color:#2dd4bf;flex:none}
.apr-section .apr-lead{margin:0 0 26px}
.apr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}
.apr-card{border:1px solid rgba(94,185,183,.22);border-radius:18px;padding:20px;background:linear-gradient(160deg,rgba(13,42,52,.85),rgba(6,24,34,.9))}
.apr-card svg{width:26px;height:26px;color:#2dd4bf;margin-bottom:10px}
.apr-card-destaque{border-color:rgba(45,212,191,.65);background:linear-gradient(160deg,rgba(13,74,66,.9),rgba(6,32,42,.95));box-shadow:0 0 34px rgba(45,212,191,.18)}
.apr-card h3,.apr-step h3,.apr-phase h3,.apr-roadmap h3{margin:0 0 8px;font-size:16px;color:#ecfeff}
.apr-card p,.apr-step p,.apr-phase p,.apr-roadmap p{margin:0;color:#a9c9c6;line-height:1.6;font-size:14px}
.apr-steps{display:grid;gap:12px}
.apr-step{display:flex;gap:16px;align-items:flex-start;border:1px solid rgba(94,185,183,.22);border-radius:18px;padding:18px;background:rgba(8,32,42,.7)}
.apr-step-icon{flex:none;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:rgba(45,212,191,.14);border:1px solid rgba(45,212,191,.4)}
.apr-step-icon svg{width:22px;height:22px;color:#2dd4bf}
.apr-alerts{display:grid;grid-template-columns:minmax(260px,380px) 1fr;gap:22px;align-items:start}
.apr-phone{border:1px solid rgba(94,234,212,.35);border-radius:26px;padding:16px;background:linear-gradient(170deg,#0a2531,#06161f);box-shadow:0 20px 50px rgba(0,0,0,.45)}
.apr-phone-head{display:flex;align-items:center;gap:8px;font-weight:800;font-size:13px;color:#d1fae5;border-bottom:1px solid rgba(94,185,183,.2);padding-bottom:10px;margin-bottom:12px}
.apr-phone-head svg{width:17px;height:17px;color:#25d366}
.apr-bubble{background:#0b3b2e;border:1px solid rgba(37,211,102,.35);border-radius:4px 16px 16px 16px;padding:12px 14px;margin-bottom:10px}
.apr-bubble-soft{background:#0a2e3a;border-color:rgba(34,211,238,.3)}
.apr-bubble p{margin:6px 0 0;font-size:13.5px;line-height:1.6;color:#e7fff3}
.apr-sim{font-size:9px;font-weight:900;letter-spacing:.14em;color:#fbbf24;border:1px solid rgba(251,191,36,.55);border-radius:999px;padding:2px 8px}
.apr-list{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.apr-list li{display:flex;gap:12px;align-items:flex-start;color:#b9d8d5;line-height:1.65;font-size:15px}
.apr-list svg{flex:none;width:21px;height:21px;color:#2dd4bf;margin-top:2px}
.apr-phases{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.apr-phase{border:1px solid rgba(94,185,183,.22);border-radius:18px;padding:20px;background:linear-gradient(160deg,rgba(13,42,52,.85),rgba(6,24,34,.9))}
.apr-phase-tag{display:inline-block;font-size:10px;font-weight:900;letter-spacing:.16em;color:#06231f;background:linear-gradient(90deg,#2dd4bf,#22d3ee);border-radius:999px;padding:3px 10px;margin-bottom:12px}
.apr-safety{display:flex;gap:14px;align-items:flex-start;margin-top:18px;border:1px solid rgba(251,191,36,.4);background:rgba(66,45,5,.35);border-radius:18px;padding:18px}
.apr-safety svg{flex:none;width:24px;height:24px;color:#fbbf24}
.apr-safety p{margin:0;color:#fde9c8;line-height:1.65;font-size:14.5px}
.apr-roadmap{list-style:none;margin:0;padding:0;display:grid;gap:0}
.apr-roadmap li{display:flex;gap:16px;padding:16px 0;border-bottom:1px dashed rgba(94,185,183,.25)}
.apr-roadmap li>span{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:900;color:#06231f;background:linear-gradient(135deg,#2dd4bf,#22d3ee);box-shadow:0 0 20px rgba(45,212,191,.4)}
.apr-final{text-align:center;margin-top:44px;border:1px solid rgba(94,234,212,.35);border-radius:26px;padding:40px 22px;background:radial-gradient(600px 260px at 50% 0%,rgba(45,212,191,.18),transparent 65%),rgba(8,32,42,.8)}
.apr-final>svg{width:30px;height:30px;color:#2dd4bf}
.apr-final h2{justify-content:center}
.apr-final p{color:#b9d8d5;margin:0 0 22px}
.apr-footer{max-width:980px;margin:56px auto 0;border-top:1px solid rgba(94,185,183,.2);padding-top:22px;text-align:center}
.apr-footer p{color:#7fa8a5;font-size:12.5px;line-height:1.7;margin:0 0 16px}
.apr-globo-mock{border:1px solid rgba(94,234,212,.35);border-radius:26px;padding:20px;background:radial-gradient(700px 320px at 30% 0%,rgba(34,211,238,.16),transparent 65%),rgba(8,32,42,.85)}
.apr-globo-stage{display:flex;gap:28px;align-items:center;flex-wrap:wrap;margin-top:16px}
.apr-globe-mock{flex:none;margin:18px}
.apr-flow{position:absolute;height:3px;border-radius:999px;background:linear-gradient(90deg,transparent,#2dd4bf,transparent);opacity:.85;transform-origin:left center}
.apr-flow.f1{width:120px;top:56px;left:26px;transform:rotate(18deg)}
.apr-flow.f2{width:96px;top:96px;left:44px;transform:rotate(-12deg);background:linear-gradient(90deg,transparent,#22d3ee,transparent)}
.apr-flow.f3{width:80px;bottom:44px;left:56px;transform:rotate(28deg);background:linear-gradient(90deg,transparent,#fbbf24,transparent)}
.apr-globo-side{flex:1;min-width:240px}
.apr-zoom{margin:0 0 14px;color:#9be9db;font-size:14px;letter-spacing:.04em}
.apr-layers{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.apr-layers span{font-size:12.5px;font-weight:700;color:#8fb8b5;border:1px solid rgba(94,185,183,.35);border-radius:999px;padding:6px 12px}
.apr-layers span.on{color:#06231f;background:linear-gradient(90deg,#2dd4bf,#22d3ee);border-color:transparent}
.apr-source{margin:0;color:#a9c9c6;font-size:13px;line-height:1.7;border-top:1px dashed rgba(94,185,183,.3);padding-top:12px}
.apr-tech{border:1px solid rgba(94,185,183,.25);border-radius:18px;overflow:hidden}
.apr-tech-row{display:grid;grid-template-columns:1.1fr 1.8fr 1fr 1.1fr;gap:12px;padding:13px 16px;font-size:13.5px;color:#b9d8d5;line-height:1.55;border-bottom:1px solid rgba(94,185,183,.14);background:rgba(8,32,42,.55)}
.apr-tech-row:last-child{border-bottom:none}
.apr-tech-row span:first-child{font-weight:800;color:#ecfeff}
.apr-tech-head{background:rgba(13,74,66,.55);font-size:10.5px;font-weight:900;letter-spacing:.14em;text-transform:uppercase}
.apr-tech-head span{color:#9be9db!important}
@media (max-width:720px){.apr-alerts{grid-template-columns:1fr}.apr-globo-stage{justify-content:center}.apr-tech-row{grid-template-columns:1fr 1fr}.apr-tech-head{display:none}}.apr-topbar-title{display:none}.apr-hero{padding-top:38px}}
@media (prefers-reduced-motion:reduce){.apr-ring{animation:none}.apr-credits a{transition:none}}
`;
