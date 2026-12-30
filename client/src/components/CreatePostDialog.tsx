/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/CreatePostDialog.tsx
 * O que é: Diálogo de criar post (versão janela).
 * ✅ PODE ALTERAR visual.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, MapPin, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { openWhatsApp } from "@/components/WhatsAppChatbot";

const formSchema = z.object({
  author: z.string().min(2, "Nome muito curto").max(50),
  type: z.literal("denuncia"),
  title: z.string().min(5, "Título muito curto").max(100),
  description: z.string().min(10, "Descrição muito curta").max(500),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  category: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface CreatePostDialogProps {
  open: boolean;
  onClose: () => void;
}

declare global {
  interface Window {
    L: any;
  }
}

const CATEGORIES = [
  "buraco",
  "iluminação",
  "saneamento",
  "trânsito",
  "enchente",
  "incêndio",
  "segurança",
  "meio ambiente",
  "infraestrutura",
  "saúde pública",
  "outro",
];

export default function CreatePostDialog({ open, onClose }: CreatePostDialogProps) {
  const { toast } = useToast();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [showMap, setShowMap] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      author: "",
      type: "denuncia",
      title: "",
      description: "",
      lat: null,
      lng: null,
      category: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (data: FormValues) => apiRequest("POST", "/api/posts", data),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ranking"] });
      toast({
        title: "Denúncia publicada!",
        description: "Sua denúncia foi registrada com sucesso.",
      });

      const loc = variables.lat && variables.lng
        ? `\n📍 *Localização:* ${variables.lat.toFixed(4)}, ${variables.lng.toFixed(4)}`
        : "";
      const cat = variables.category ? `\n🏷️ *Categoria:* ${variables.category}` : "";
      const msg =
        `🚨 *Nova Denúncia — RUA*\n\n` +
        `👤 *Autor:* ${variables.author}\n` +
        `📌 *Título:* ${variables.title}${cat}\n` +
        `📝 *Descrição:* ${variables.description}${loc}\n\n` +
        `_Enviado pelo app RUA — Cidade Inteligente_`;
      openWhatsApp(msg);

      form.reset();
      setSelectedCoords(null);
      setShowMap(false);
      onClose();
    },
    onError: () => {
      toast({
        title: "Erro ao publicar",
        description: "Tente novamente em alguns instantes.",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (!showMap || !mapRef.current || mapInstanceRef.current) return;

    const L = window.L;
    if (!L) return;

    setTimeout(() => {
      if (!mapRef.current) return;
      const map = L.map(mapRef.current, {
        center: [-8.6207, -36.2933],
        zoom: 14,
        zoomControl: true,
        attributionControl: false,
      });

      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        attribution: "Tiles © Esri, Maxar, Earthstar Geographics, and the GIS User Community",
      }).addTo(map);

      const icon = L.divIcon({
        html: `<div style="width:24px;height:24px;background:hsl(199,92%,59%);border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.5)"></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 24],
        className: "",
      });

      map.on("click", (e: any) => {
        const { lat, lng } = e.latlng;
        if (markerRef.current) map.removeLayer(markerRef.current);
        markerRef.current = L.marker([lat, lng], { icon }).addTo(map);
        setSelectedCoords({ lat, lng });
        form.setValue("lat", lat);
        form.setValue("lng", lng);
      });

      mapInstanceRef.current = map;
    }, 100);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, [showMap]);

  useEffect(() => {
    if (!open) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      setShowMap(false);
      setSelectedCoords(null);
    }
  }, [open]);

  function onSubmit(data: FormValues) {
    mutation.mutate(data);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="glass-card border-border max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            Nova Denúncia
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="author"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground text-xs">Seu nome</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="Ex: Maria Silva"
                      className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground"
                      data-testid="input-author"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground text-xs">Problema identificado</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="Ex: Buraco na Rua das Flores"
                      className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground"
                      data-testid="input-title"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground text-xs">Categoria</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ""}>
                    <FormControl>
                      <SelectTrigger
                        className="bg-muted/50 border-border text-foreground"
                        data-testid="select-category"
                      >
                        <SelectValue placeholder="Selecione a categoria" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-card border-border">
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat} className="text-foreground">
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground text-xs">Descrição</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Descreva o problema com detalhes — local, horário, gravidade, pessoas envolvidas..."
                      className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground resize-none"
                      rows={4}
                      data-testid="textarea-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs mb-2"
                onClick={() => setShowMap((v) => !v)}
                data-testid="button-toggle-map"
              >
                <MapPin className="w-3 h-3 mr-2" />
                {showMap ? "Ocultar mapa" : "Marcar localização (opcional)"}
              </Button>

              {selectedCoords && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs text-primary">
                    Localização marcada: {selectedCoords.lat.toFixed(4)}, {selectedCoords.lng.toFixed(4)}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-4 w-4"
                    onClick={() => {
                      setSelectedCoords(null);
                      form.setValue("lat", null);
                      form.setValue("lng", null);
                      if (markerRef.current && mapInstanceRef.current) {
                        mapInstanceRef.current.removeLayer(markerRef.current);
                        markerRef.current = null;
                      }
                    }}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              )}

              {showMap && (
                <div
                  ref={mapRef}
                  className="w-full h-52 rounded-md border border-border overflow-hidden"
                  data-testid="map-location"
                />
              )}
              {showMap && (
                <p className="text-xs text-muted-foreground mt-1">Clique no mapa para marcar a localização</p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onClose}
                data-testid="button-cancel"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={mutation.isPending}
                data-testid="button-submit-post"
              >
                {mutation.isPending ? "Publicando..." : "Publicar Denúncia"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
