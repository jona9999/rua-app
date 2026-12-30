/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/WhatsAppChatbot.tsx
 * O que é: Conceito de alertas por WhatsApp (futuro, com consentimento).
 * ⛔ NÃO prometer alerta ativo antes de existir de verdade.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { MessageCircle, X, Send, MapPin, AlertTriangle, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";

const WHATSAPP_NUMBER = "5587999999999";

const quickMessages = [
  { label: "Reportar um problema", icon: AlertTriangle, color: "text-destructive", msg: "Olá! Quero reportar um problema urbano na minha cidade através do app RUA." },
  { label: "Dúvida sobre a plataforma", icon: MessageCircle, color: "text-primary", msg: "Olá! Tenho uma dúvida sobre como usar o app RUA." },
  { label: "Indicar setor responsável", icon: MapPin, color: "text-emerald-400", msg: "Olá! Preciso de ajuda para identificar o setor responsável por um problema na minha rua." },
  { label: "Anunciar um produto", icon: ShoppingBag, color: "text-emerald-400", msg: "Olá! Quero saber como anunciar um produto no marketplace do RUA." },
];

export function openWhatsApp(message: string) {
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank");
}

export default function WhatsAppChatbot() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-24 right-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="glass-card rounded-2xl border border-border w-72 shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
          <div className="bg-[#25D366]/15 border-b border-[#25D366]/20 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#25D366]/20 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-[#25D366]">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Assistente RUA</p>
                <p className="text-[10px] text-[#25D366]">via WhatsApp · Meta</p>
              </div>
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-muted-foreground"
              onClick={() => setOpen(false)}
              data-testid="button-close-chatbot"
            >
              <X className="w-3 h-3" />
            </Button>
          </div>

          <div className="p-4 space-y-3">
            <div className="bg-muted/50 rounded-xl rounded-tl-none p-3 text-xs text-foreground leading-relaxed">
              Olá! Sou o assistente do <strong>RUA</strong>. Como posso ajudar você hoje? Escolha uma opção abaixo ou envie sua dúvida direto pelo WhatsApp 👇
            </div>

            <div className="space-y-2">
              {quickMessages.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    className="w-full flex items-center gap-2 text-left px-3 py-2 rounded-lg border border-border hover:bg-accent/50 transition-colors text-xs text-foreground"
                    onClick={() => {
                      openWhatsApp(item.msg);
                      setOpen(false);
                    }}
                    data-testid={`chatbot-option-${item.label}`}
                  >
                    <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${item.color}`} />
                    {item.label}
                    <Send className="w-3 h-3 ml-auto text-muted-foreground" />
                  </button>
                );
              })}
            </div>

            <button
              className="w-full flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-semibold py-2.5 rounded-xl transition-colors"
              onClick={() => {
                openWhatsApp("Olá! Quero falar com o suporte do app RUA.");
                setOpen(false);
              }}
              data-testid="button-open-whatsapp"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              Abrir WhatsApp
            </button>

            <p className="text-[10px] text-muted-foreground text-center">
              As mensagens são enviadas via Meta · WhatsApp Business
            </p>
          </div>
        </div>
      )}

      <button
        className="w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#1da851] shadow-lg hover:shadow-[#25D366]/30 flex items-center justify-center transition-all duration-200 hover:scale-105"
        onClick={() => setOpen((v) => !v)}
        data-testid="button-whatsapp-chatbot"
        aria-label="Abrir chatbot WhatsApp"
      >
        {open ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <svg viewBox="0 0 24 24" className="w-7 h-7 fill-white">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
          </svg>
        )}
      </button>
    </div>
  );
}
