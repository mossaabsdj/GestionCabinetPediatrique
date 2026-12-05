"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Stethoscope,
  Users,
  Activity,
  FileText,
  Pill,
  TestTube,
  Syringe,
  ShieldCheck,
  Code2,
  Phone,
  Mail,
  MapPin,
  Star,
  MessageSquare,
  Send,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Layers,
  Heart,
  Globe,
  Database,
  Calendar,
  Clock,
  ThumbsUp,
  Cpu,
  Smartphone,
  ExternalLink,
  ArrowRight,
  Play,
  TrendingUp,
  TrendingDown,
  Settings,
  Maximize2,
  ZoomIn,
  Wallet,
  CreditCard,
  Coins,
  Receipt,
  BarChart3,
  PieChart,
  DollarSign,
  AlertCircle,
  Bot,
  Zap,
  Wifi,
  X,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

// === Carousel Slides Data (Captures d'écran réelles du Cabinet Pédiatrique) ===
const CAROUSEL_SLIDES = [
  {
    id: 1,
    title: "Tableau de Bord & Analytique Médicale",
    subtitle: "Statistiques en temps réel & Flux d'activité du cabinet",
    desc: "Suivi instantané de l'activité pédiatrique : volume mensuel et hebdomadaire des consultations, répartition horaire moyenne, ratios de fréquentation et indicateurs financiers du cabinet.",
    badge: "Dashboard & Stats",
    icon: Activity,
    color: "from-blue-600 to-indigo-600",
    image: "/Apropos/stats.png",
    link: "/Accueill",
    linkLabel: "Accéder au Tableau de Bord",
  },
  {
    id: 2,
    title: "Registre des Consultations Pédiatriques",
    subtitle: "Historique médical & Recherche multicritère",
    desc: "Centralisation des dossiers de consultation : recherche instantanée par patient, filtrage par date, aperçu rapide des diagnostics, constantes enregistrées et état de la salle d'attente.",
    badge: "Consultations",
    icon: Stethoscope,
    color: "from-emerald-600 to-teal-600",
    image: "/Apropos/consultations.png",
    link: "/Consulter",
    linkLabel: "Gérer les Consultations",
  },
  {
    id: 17,
    title: "Chat Assistant IA Médical",
    subtitle: "Aide à la rédaction et à la synthèse clinique en temps réel",
    desc: "Discutez avec l'assistant IA depuis n'importe quelle page : rédaction de justifications et de courriers pour confrères, explications claires aux parents et synthèse des signes de gravité, avec réponses en streaming et copie en 1 clic.",
    badge: "Chat IA",
    icon: Sparkles,
    color: "from-[var(--color-600)] to-[var(--color-800)]",
    image: "/Apropos/chatia.png",
    link: "/Consulter",
    linkLabel: "Essayer l'Assistant IA",
  },
  {
    id: 3,
    title: "Dossier Clinique & Détails de Consultation",
    subtitle: "Synthèse clinique complète en fenêtre modale",
    desc: "Aperçu approfondi de chaque visite médicale : examen clinique, motif, constantes biométriques, ordonnances délivrées, bilans biologiques prescrits et observations médicales.",
    badge: "Détails Consultation",
    icon: FileText,
    color: "from-teal-600 to-cyan-600",
    image: "/Apropos/consultationsmodal.png",
    link: "/Consulter",
    linkLabel: "Consulter un Dossier",
  },
  {
    id: 4,
    title: "Nouvelle Consultation & Constantes Vitales",
    subtitle: "Saisie guidée et rapide adaptée à la pédiatrie",
    desc: "Interface optimisée pour enregistrer le motif de consultation, antécédents, constantes vitales (poids, taille, périmètre crânien, saturation O2, température) et diagnostic médical.",
    badge: "Nouvelle Consultation",
    icon: Heart,
    color: "from-rose-600 to-pink-600",
    image: "/Apropos/newconsultation.png",
    link: "/Consulter",
    linkLabel: "Nouvelle Consultation",
  },
  {
    id: 5,
    title: "Courbes de Croissance Pédiatrique (OMS)",
    subtitle: "Suivi biométrique global & Couloirs de percentiles",
    desc: "Génération automatique des courbes de développement de l'enfant (Poids, Taille, Périmètre Crânien) selon les référentiels OMS afin d'évaluer la croissance et dépister toute cassure.",
    badge: "Courbes OMS",
    icon: Activity,
    color: "from-violet-600 to-purple-600",
    image: "/Apropos/courbe.png",
    link: "/Consulter",
    linkLabel: "Consulter les Courbes",
  },
  {
    id: 6,
    title: "Courbe d'Évolution Pondérale (Poids / Âge)",
    subtitle: "Surveillance de la prise de poids infantile",
    desc: "Tracé précis de la courbe de poids selon les normes pédiatriques de l'OMS (médiane et écarts-types) pour un contrôle nutritionnel et néonatal rigoureux.",
    badge: "Courbe Poids",
    icon: Activity,
    color: "from-cyan-600 to-blue-600",
    image: "/Apropos/courbe_poids.png",
    link: "/Consulter",
    linkLabel: "Voir Courbe de Poids",
  },
  {
    id: 7,
    title: "Courbe de Croissance Staturale (Taille / Âge)",
    subtitle: "Évaluation de la vitesse de croissance en taille",
    desc: "Visualisation de l'évolution de la taille de l'enfant au cours des visites pédiatriques, permettant un repérage immédiat des retards staturaux et un suivi thérapeutique fiable.",
    badge: "Courbe Taille",
    icon: Activity,
    color: "from-amber-600 to-orange-600",
    image: "/Apropos/courbe_taile.png",
    link: "/Consulter",
    linkLabel: "Voir Courbe de Taille",
  },
  {
    id: 8,
    title: "Courbe du Périmètre Crânien (PC / Âge)",
    subtitle: "Surveillance neurodéveloppementale du nourrisson",
    desc: "Suivi continu de la circonférence crânienne indispensable chez le jeune enfant pour contrôler le développement cérébral et détecter précocement les anomalies crâniennes.",
    badge: "Périmètre Crânien",
    icon: Activity,
    color: "from-emerald-600 to-green-600",
    image: "/Apropos/courbe_pc.png",
    link: "/Consulter",
    linkLabel: "Voir Courbe du PC",
  },
  {
    id: 9,
    title: "Prescriptions, Bilans & Justificatifs",
    subtitle: "Édition médicale rapide & Impression A4 officielle",
    desc: "Module unifié pour prescrire des médicaments avec posologie et durée, ordonner des examens biologiques ou radiologiques, et rédiger des certificats de dispense ou justificatifs.",
    badge: "Ordonnances & Bilans",
    icon: Pill,
    color: "from-indigo-600 to-blue-600",
    image: "/Apropos/newordanance&bilan&justification.png",
    link: "/Consulter",
    linkLabel: "Créer une Prescription",
  },
  {
    id: 10,
    title: "Modèles Prédéfinis & Protocoles Types",
    subtitle: "Gain de temps lors des consultations de routine",
    desc: "Bibliothèque personnalisable d'ordonnances types (angines, bronchiolites, otites) et de bilans fréquents. Insérez un protocole pédiatrique complet en un seul clic.",
    badge: "Modèles Types",
    icon: Layers,
    color: "from-pink-600 to-rose-600",
    image: "/Apropos/predefinetypeforodanance&bilan&justification.png",
    link: "/Predifined",
    linkLabel: "Configurer les Modèles",
  },
  {
    id: 11,
    title: "Paramètres du Cabinet & En-têtes Bilingues",
    subtitle: "Personnalisation officielle des impressions (FR / AR)",
    desc: "Configuration sur-mesure de l'en-tête médical : nom du praticien, spécialités en français et arabe, coordonnées, logo du cabinet et marges d'impression pour ordonnances.",
    badge: "Paramètres & En-tête",
    icon: Settings,
    color: "from-orange-600 to-amber-600",
    image: "/Apropos/ordananceheaderparams.png",
    link: "/Params",
    linkLabel: "Ouvrir les Paramètres",
  },
  {
    id: 12,
    title: "Écran de Démarrage & Initialisation Sécurisée",
    subtitle: "Expérience fluide et chargement des configurations",
    desc: "Écran de démarrage moderne assurant la connexion transparente à la base de données, l'initialisation des thèmes du cabinet et le chargement ultra-rapide de l'application.",
    badge: "Accueil & Lancement",
    icon: Sparkles,
    color: "from-purple-600 to-violet-600",
    image: "/Apropos/loadingscreen.png",
    link: "/Accueill",
    linkLabel: "Lancer l'Application",
  },
  {
    id: 13,
    title: "Finances, Trésorerie & Bénéfice Net",
    subtitle: "Pilotage en temps réel des recettes, charges et bénéfices",
    desc: "Tableau de bord financier complet : calcul automatique du Bénéfice Net (Versements reçus moins Dépenses réelles), suivi du Crédit Patients Global et filtrage multi-périodes.",
    badge: "Finance & Bénéfice",
    icon: Wallet,
    color: "from-emerald-600 to-teal-700",
    mockup: "finance-benefice",
    link: "/Finance",
    linkLabel: "Ouvrir Finance & Trésorerie",
  },
  {
    id: 14,
    title: "Versements & Paiements Patients",
    subtitle: "Règlements multi-tranches & Suivi des créances",
    desc: "Encaissement des versements par consultation (Espèces, règlements partiels ou soldés), calcul instantané du reste à payer et gestion centralisée des patients débiteurs.",
    badge: "Versements & Paiements",
    icon: Coins,
    color: "from-cyan-600 to-emerald-600",
    mockup: "versement-paiement",
    link: "/Patients",
    linkLabel: "Voir Paiements Patients",
  },
  {
    id: 15,
    title: "Statistiques Financières & Graphiques",
    subtitle: "Évolution Recettes / Dépenses / Bénéfice & Répartition",
    desc: "Visualisation analytique avancée : courbes chronologiques des recettes, dépenses et bénéfice net, comparatif mensuel en barres et répartition des consultations soldées, partielles et impayées.",
    badge: "Stats Financières",
    icon: BarChart3,
    color: "from-blue-600 to-cyan-600",
    mockup: "finance-stats",
    link: "/Finance",
    linkLabel: "Explorer les Statistiques",
  },
  {
    id: 16,
    title: "Gestion des Dépenses & Charges du Cabinet",
    subtitle: "Traçabilité des décaissements & Filtrage par période",
    desc: "Enregistrement, modification et suivi détaillé des charges de fonctionnement du cabinet avec recherche instantanée par motif et impact direct sur le bénéfice net.",
    badge: "Dépenses & Charges",
    icon: Receipt,
    color: "from-rose-600 to-orange-600",
    mockup: "depenses",
    link: "/Depenses",
    linkLabel: "Gérer les Dépenses",
  },
];

// === New Financial & Analytics Highlights Data ===
const NEW_FINANCIAL_MODULES = [
  {
    icon: Coins,
    badge: "Versements",
    title: "Versements & Encaissements",
    desc: "Enregistrez des versements partiels ou complets sur chaque consultation, avec mode de règlement, date et suivi instantané des patients débiteurs.",
    metrics: ["Multi-versements par visite", "Sélection rapide des débiteurs", "Journal chronologique"],
    accent: "emerald",
    link: "/Finance",
    linkLabel: "Gérer les Versements",
  },
  {
    icon: CreditCard,
    badge: "Paiements",
    title: "Paiements & Crédits Patients",
    desc: "Vue financière intégrée dans chaque dossier patient : statut Soldée, Partielle ou Impayée, calcul du reste à payer et historique complet des règlements.",
    metrics: ["Statuts Payé / Partiel / Impayé", "Reste à payer automatique", "Historique par dossier"],
    accent: "blue",
    link: "/Patients",
    linkLabel: "Voir Dossiers Patients",
  },
  {
    icon: Wallet,
    badge: "Bénéfice & Dépenses",
    title: "Bénéfice Net & Charges",
    desc: "Calcul automatique du Bénéfice Net (Versements encaissés − Dépenses réelles) avec badge Positif / Déficit et gestion dédiée des charges du cabinet.",
    metrics: ["Total Versements vs Dépenses", "Bénéfice Net en temps réel", "Suivi des charges"],
    accent: "teal",
    link: "/Depenses",
    linkLabel: "Accéder aux Dépenses",
  },
  {
    icon: BarChart3,
    badge: "Statistiques",
    title: "Statistiques Médicales & Financières",
    desc: "Double analytique : activité clinique (consultations, horaires, top médicaments) et courbes financières (évolution Recettes, Dépenses, Bénéfice et taux de recouvrement).",
    metrics: ["Courbes Recettes & Bénéfice", "Répartition des règlements", "Stats cliniques /Accueill"],
    accent: "indigo",
    link: "/Accueill",
    linkLabel: "Ouvrir les Statistiques",
  },
];

// === Built-in Interactive UI Preview Renderer for Modules Without Static Screenshots ===
function SlideMockupPreview({ type, compact = false }) {
  if (type === "finance-benefice") {
    return (
      <div className={`w-full h-full bg-slate-50 text-slate-800 flex flex-col justify-between ${compact ? "p-2 gap-1.5" : "p-3 sm:p-4 gap-2.5"} overflow-hidden select-none`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="p-1 rounded-lg bg-emerald-600 text-white">
              <DollarSign className={compact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
            </div>
            <span className={`font-extrabold text-slate-800 ${compact ? "text-[8px]" : "text-xs"}`}>
              Finances & Trésorerie
            </span>
          </div>
          <span className={`px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold ${compact ? "text-[7px]" : "text-[10px]"}`}>
            Ce mois
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {[
            { label: "Versements", val: "+148 000 DZD", cls: "border-emerald-200 text-emerald-700" },
            { label: "Dépenses", val: "-32 500 DZD", cls: "border-rose-200 text-rose-700" },
            { label: "Bénéfice Net", val: "115 500 DZD", cls: "border-emerald-400 text-emerald-800 bg-emerald-50/40" },
            { label: "Crédit Global", val: "14 000 DZD", cls: "border-amber-200 text-amber-800" },
          ].map((kpi) => (
            <div key={kpi.label} className={`rounded-lg bg-white border ${kpi.cls} ${compact ? "p-1" : "p-2"} shadow-2xs`}>
              <div className={`${compact ? "text-[6px]" : "text-[9px]"} uppercase font-bold opacity-80 truncate`}>{kpi.label}</div>
              <div className={`${compact ? "text-[7px]" : "text-[11px]"} font-extrabold truncate mt-0.5`}>{kpi.val}</div>
            </div>
          ))}
        </div>

        {!compact && (
          <div className="grid grid-cols-2 gap-2 flex-1 min-h-0">
            <div className="bg-white rounded-lg border border-slate-200 p-2 flex flex-col justify-between">
              <div className="text-[10px] font-bold text-emerald-700 flex items-center justify-between border-b border-slate-100 pb-1">
                <span>Versements récents</span>
                <span className="text-[9px] bg-emerald-50 px-1.5 py-0.5 rounded">+Encaissement</span>
              </div>
              <div className="space-y-1 mt-1 text-[9px]">
                <div className="flex justify-between"><span>Consultation #142 · Espèces</span><span className="font-bold text-emerald-700">+2 000 DZD</span></div>
                <div className="flex justify-between"><span>Consultation #141 · Espèces</span><span className="font-bold text-emerald-700">+2 500 DZD</span></div>
                <div className="flex justify-between"><span>Consultation #139 · Solde</span><span className="font-bold text-emerald-700">+1 500 DZD</span></div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-slate-200 p-2 flex flex-col justify-between">
              <div className="text-[10px] font-bold text-rose-700 flex items-center justify-between border-b border-slate-100 pb-1">
                <span>Dépenses & Charges</span>
                <span className="text-[9px] bg-rose-50 px-1.5 py-0.5 rounded">-Décaissement</span>
              </div>
              <div className="space-y-1 mt-1 text-[9px]">
                <div className="flex justify-between"><span>Consommables médicaux</span><span className="font-bold text-rose-700">-12 000 DZD</span></div>
                <div className="flex justify-between"><span>Entretien & hygiène</span><span className="font-bold text-rose-700">-8 500 DZD</span></div>
                <div className="flex justify-between"><span>Facture électricité / internet</span><span className="font-bold text-rose-700">-12 000 DZD</span></div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (type === "versement-paiement") {
    return (
      <div className={`w-full h-full bg-slate-50 text-slate-800 flex flex-col justify-between ${compact ? "p-2 gap-1.5" : "p-3 sm:p-4 gap-2.5"} overflow-hidden select-none`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="p-1 rounded-lg bg-cyan-600 text-white">
              <Coins className={compact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
            </div>
            <span className={`font-extrabold ${compact ? "text-[8px]" : "text-xs"}`}>
              Paiements & Versements Patient
            </span>
          </div>
          <span className={`px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold ${compact ? "text-[7px]" : "text-[10px]"}`}>
            Recouvrement 88%
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <div className={`bg-white rounded-lg border border-slate-200 ${compact ? "p-1" : "p-2"}`}>
            <div className={`${compact ? "text-[6px]" : "text-[9px]"} text-slate-500 font-semibold`}>Total Consultations</div>
            <div className={`${compact ? "text-[7px]" : "text-[11px]"} font-extrabold text-slate-800`}>12 000 DZD</div>
          </div>
          <div className={`bg-white rounded-lg border border-emerald-200 ${compact ? "p-1" : "p-2"}`}>
            <div className={`${compact ? "text-[6px]" : "text-[9px]"} text-emerald-700 font-semibold`}>Total Payé</div>
            <div className={`${compact ? "text-[7px]" : "text-[11px]"} font-extrabold text-emerald-700`}>10 500 DZD</div>
          </div>
          <div className={`bg-white rounded-lg border border-amber-200 ${compact ? "p-1" : "p-2"}`}>
            <div className={`${compact ? "text-[6px]" : "text-[9px]"} text-amber-700 font-semibold`}>Reste / Crédit</div>
            <div className={`${compact ? "text-[7px]" : "text-[11px]"} font-extrabold text-amber-700`}>1 500 DZD</div>
          </div>
        </div>

        {!compact && (
          <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1.5 flex-1">
            <div className="text-[10px] font-bold text-slate-700 border-b border-slate-100 pb-1 flex justify-between">
              <span>Détail des consultations & règlements</span>
              <span className="text-emerald-700">+ Nouveau versement</span>
            </div>
            {[
              { id: "Visite #3", prix: "2 500 DZD", paye: "2 500 DZD", status: "Payé", badge: "bg-emerald-100 text-emerald-700" },
              { id: "Visite #2", prix: "2 500 DZD", paye: "1 000 DZD", status: "Partiel", badge: "bg-amber-100 text-amber-700" },
              { id: "Visite #1", prix: "2 000 DZD", paye: "0 DZD", status: "Impayé", badge: "bg-rose-100 text-rose-700" },
            ].map((row) => (
              <div key={row.id} className="flex items-center justify-between text-[9.5px] py-1 border-b border-slate-50 last:border-0">
                <span className="font-semibold text-slate-700">{row.id}</span>
                <span className="text-slate-500">Prix : {row.prix}</span>
                <span className="text-emerald-700 font-semibold">Payé : {row.paye}</span>
                <span className={`px-1.5 py-0.5 rounded-full font-bold text-[8.5px] ${row.badge}`}>{row.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (type === "finance-stats") {
    return (
      <div className={`w-full h-full bg-slate-50 text-slate-800 flex flex-col justify-between ${compact ? "p-2 gap-1.5" : "p-3 sm:p-4 gap-2.5"} overflow-hidden select-none`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="p-1 rounded-lg bg-blue-600 text-white">
              <BarChart3 className={compact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
            </div>
            <span className={`font-extrabold ${compact ? "text-[8px]" : "text-xs"}`}>
              Statistiques Financières & Bénéfice
            </span>
          </div>
          <div className="flex items-center gap-2 text-[8px] font-bold">
            <span className="text-emerald-600">● Recettes</span>
            <span className="text-rose-600">● Dépenses</span>
            <span className="text-blue-600">● Bénéfice</span>
          </div>
        </div>

        <div className={`bg-white rounded-lg border border-slate-200 ${compact ? "p-1.5" : "p-2.5"} flex-1 flex flex-col justify-between`}>
          <svg viewBox="0 0 320 90" className="w-full h-full max-h-28 overflow-visible">
            <line x1="0" y1="75" x2="320" y2="75" stroke="#e2e8f0" strokeWidth="1" />
            <line x1="0" y1="45" x2="320" y2="45" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="0" y1="15" x2="320" y2="15" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3 3" />
            <path d="M 10 60 L 70 42 L 130 48 L 190 25 L 250 30 L 310 12 L 310 75 L 10 75 Z" fill="#10b98122" />
            <polyline fill="none" stroke="#059669" strokeWidth="2.5" points="10,60 70,42 130,48 190,25 250,30 310,12" />
            <polyline fill="none" stroke="#e11d48" strokeWidth="2" points="10,68 70,62 130,66 190,58 250,60 310,55" />
            <polyline fill="none" stroke="#2563eb" strokeWidth="2.5" strokeDasharray="4 2" points="10,67 70,55 130,57 190,42 250,45 310,32" />
          </svg>
          {!compact && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center text-[9px]">
              <div className="p-1 rounded bg-emerald-50 text-emerald-700 font-bold">Soldées: 74%</div>
              <div className="p-1 rounded bg-amber-50 text-amber-700 font-bold">Partielles: 18%</div>
              <div className="p-1 rounded bg-rose-50 text-rose-700 font-bold">Impayées: 8%</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full h-full bg-slate-50 text-slate-800 flex flex-col justify-between ${compact ? "p-2 gap-1.5" : "p-3 sm:p-4 gap-2.5"} overflow-hidden select-none`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <div className="p-1 rounded-lg bg-rose-600 text-white">
            <Receipt className={compact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
          </div>
          <span className={`font-extrabold ${compact ? "text-[8px]" : "text-xs"}`}>
            Gestion des Dépenses
          </span>
        </div>
        <span className={`px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold ${compact ? "text-[7px]" : "text-[10px]"}`}>
          -32 500 DZD
        </span>
      </div>

      <div className={`bg-white rounded-lg border border-slate-200 ${compact ? "p-1.5" : "p-2.5"} flex-1 space-y-1.5`}>
        {[
          { motif: "Fournitures médicales & vaccins", date: "04/12/2026", montant: "-14 500 DZD" },
          { motif: "Loyer & charges cabinet", date: "01/12/2026", montant: "-12 000 DZD" },
          { motif: "Papeterie ordonnances A4", date: "28/11/2026", montant: "-6 000 DZD" },
        ].slice(0, compact ? 2 : 3).map((d) => (
          <div key={d.motif} className="flex items-center justify-between border-b border-slate-100 pb-1 last:border-0">
            <div className="truncate pr-2">
              <div className={`${compact ? "text-[7px]" : "text-[10px]"} font-bold text-slate-800 truncate`}>{d.motif}</div>
              {!compact && <div className="text-[8.5px] text-slate-400">{d.date}</div>}
            </div>
            <span className={`${compact ? "text-[7px]" : "text-[10px]"} font-extrabold text-rose-600 whitespace-nowrap`}>
              {d.montant}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// === AI Assistant Badge (top section, theme colors) ===
function FloatingAI() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(0);

  const tips = [
    "Rédige un certificat médical…",
    "Explique le traitement aux parents…",
    "Résume les signes de gravité…",
    "Courrier pour un confrère…",
  ];

  const features = [
    { icon: FileText, label: "Justifications & courriers" },
    { icon: MessageSquare, label: "Explications aux parents" },
    { icon: Stethoscope, label: "Synthèses cliniques" },
    { icon: Copy, label: "Copie en 1 clic" },
  ];

  useEffect(() => {
    const t = setInterval(() => setTip((p) => (p + 1) % tips.length), 3000);
    return () => clearInterval(t);
  }, []);

  return (
    <motion.div
      className="relative max-w-7xl mx-auto flex justify-end -mt-2 mb-6 z-30"
      initial={{ opacity: 0, y: -30, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.4 }}
    >
      {/* Bobbing pill */}
      <motion.div
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
        className="relative"
      >
        {/* Pulsing glow */}
        <motion.div
          className="absolute -inset-1 rounded-full bg-gradient-to-r from-[var(--color-400)] via-[var(--color-500)] to-[var(--color-700)] blur-md"
          animate={{ opacity: [0.35, 0.8, 0.35], scale: [1, 1.07, 1] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
        />

        <motion.button
          type="button"
          onClick={() => setOpen((o) => !o)}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="relative flex items-center gap-3 pl-2 pr-4 py-2 rounded-full bg-white/90 backdrop-blur-xl border border-[var(--color-200)] shadow-xl cursor-pointer"
        >
          <span className="relative flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-[var(--color-500)] to-[var(--color-700)] text-white overflow-hidden">
            <motion.span
              animate={{ rotate: [0, 15, -15, 0], scale: [1, 1.15, 1] }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <Sparkles className="w-5 h-5" />
            </motion.span>
            <motion.span
              className="absolute inset-0 bg-white/30"
              initial={{ x: "-120%" }}
              animate={{ x: ["-120%", "120%"] }}
              transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.5 }}
              style={{ skewX: -20 }}
            />
          </span>

          <span className="text-left hidden sm:block">
            <span className="flex items-center gap-1.5 text-sm font-extrabold bg-gradient-to-r from-[var(--color-700)] to-[var(--color-500)] bg-clip-text text-transparent">
              Assistant IA
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </span>
            <span className="block h-4 overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.span
                  key={tip}
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -14, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="block text-[11px] text-gray-500"
                >
                  {tips[tip]}
                </motion.span>
              </AnimatePresence>
            </span>
          </span>
        </motion.button>
      </motion.div>

      {/* Expandable panel (anchored under the pill) */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="absolute top-full right-0 mt-3 w-[300px] rounded-2xl bg-white/95 backdrop-blur-xl border border-[var(--color-200)] shadow-2xl overflow-hidden origin-top-right"
          >
            <div className="p-4 bg-gradient-to-br from-[var(--color-600)] to-[var(--color-800)] text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Sparkles className="w-4 h-4" /> Assistant IA Médical
                </div>
                <button
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-md hover:bg-white/20 cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-white/85 mt-1.5 leading-relaxed">
                Disponible partout dans l'application, en streaming temps réel.
              </p>
            </div>

            <div className="p-3 space-y-1.5">
              {features.map((f, i) => {
                const I = f.icon;
                return (
                  <motion.div
                    key={f.label}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.08 * i }}
                    className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--color-50)] transition-colors"
                  >
                    <span className="p-1.5 rounded-md bg-[var(--color-100)] text-[var(--color-700)]">
                      <I className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-gray-700">{f.label}</span>
                  </motion.div>
                );
              })}
            </div>

            <div className="p-3 pt-0">
              <Button
                onClick={() => router.push("/Consulter")}
                className="w-full rounded-xl bg-[var(--color-600)] hover:bg-[var(--color-700)] text-white text-xs font-bold h-9 cursor-pointer"
              >
                Essayer l'assistant <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// === Features Data ===
const FEATURES = [
  {
    icon: Stethoscope,
    title: "Dossier Médical Pédiatrique",
    desc: "Suivi de croissance infantile, constantes cliniques et antécédents médicaux complets.",
  },
  {
    icon: Coins,
    title: "Versements & Paiements Patients",
    desc: "Encaissement multi-tranches par consultation, calcul automatique du reste à payer et suivi des patients débiteurs.",
  },
  {
    icon: Wallet,
    title: "Trésorerie, Dépenses & Bénéfice Net",
    desc: "Calcul en temps réel du bénéfice net (versements moins dépenses réelles), suivi des charges et crédits globaux.",
  },
  {
    icon: BarChart3,
    title: "Statistiques Médicales & Financières",
    desc: "Tableaux de bord cliniques et courbes comparatives Recettes, Dépenses, Bénéfice et répartition des règlements.",
  },
  {
    icon: Pill,
    title: "Ordonnances & Recettes Types",
    desc: "Modèles d'ordonnances prédéfinis pour accélérer les consultations de routine.",
  },
  {
    icon: Syringe,
    title: "Suivi Vaccinal Automatisé",
    desc: "Gestion des protocoles vaccinaux avec traçabilité des doses et rappels.",
  },
  {
    icon: Database,
    title: "Base Cloud & Sauvegarde Chiffrée",
    desc: "Synchronisation Neon PostgreSQL, sauvegardes AES-256-GCM et restauration intégrale sécurisée.",
  },
  {
    icon: ShieldCheck,
    title: "Impression Hybride Web & Desktop",
    desc: "Compatibilité d'impression universelle pour ordonnances, bilans et justificatifs.",
  },
  {
    icon: Activity,
    title: "Courbes de Croissance OMS",
    desc: "Suivi automatisé du poids, de la taille et du périmètre crânien selon les courbes officielles de l'OMS.",
  },
  {
    icon: Sparkles,
    title: "Assistant IA Médical Intégré",
    desc: "Rédaction de justifications, courriers pour confrères et explications claires aux parents, accessible partout dans l'application.",
  },
  {
    icon: Zap,
    title: "IA en Streaming Temps Réel",
    desc: "Réponses affichées au fil de l'écriture avec arrêt instantané, rendu Markdown structuré et copie en 1 clic.",
  },
  {
    icon: Wifi,
    title: "IA Sécurisée & Détection Hors Ligne",
    desc: "Garde-fous médicaux (aucune donnée patient inventée) et détection automatique de l'état en ligne / hors connexion.",
  },
];

// === Initial Reviews Data ===
const INITIAL_REVIEWS = [
  {
    id: 1,
    name: "Professeur",
    role: "Chef de Service & Spécialiste en Pédiatrie",
    avatar: "PR",
    rating: 5,
    date: "28 Août 2026",
    comment:
      "Une solution logicielle sur-mesure d'une efficacité remarquable. Le gain de temps lors des consultations est énorme, notamment pour l'édition des ordonnances et le suivi des courbes pédiatriques.",
    verified: true,
  },
  {
    id: 2,
    name: "Secrétariat Médical Cabinet",
    role: "Gestion Accueil & Dossiers",
    avatar: "SM",
    rating: 5,
    date: "25 Août 2026",
    comment:
      "L'interface est très agréable et réactive. La recherche des patients et l'archivage des bilans se font en quelques secondes. Les thèmes de couleurs personnalisables sont superbes !",
    verified: true,
  },
  {
    id: 3,
    name: "Dr. Karim B.",
    role: "Médecin Généraliste Collaborateur",
    avatar: "KB",
    rating: 5,
    date: "15 Août 2026",
    comment:
      "Excellente conception logicielle ! La compatibilité navigateur web et l'accès direct via Neon PostgreSQL offrent une flexibilité parfaite pour travailler depuis n'importe quel poste.",
    verified: true,
  },
];

// === Animation Variants with viewport once: false ===
const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" },
  },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12 },
  },
};

export default function AproposPage() {
  const router = useRouter();
  const [cabinetInfo, setCabinetInfo] = useState({
    cabinetName: "Cabinet Pédiatrique",
    doctorName: "Professeur",
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("cabinet");
        if (stored) {
          const parsed = JSON.parse(stored);
          setCabinetInfo({
            cabinetName: parsed.cabinetName || "Cabinet Pédiatrique",
            doctorName: parsed.doctorName || "Professeur",
          });
        }
      } catch (_) {}
    }
    fetch("/api/cabinet")
      .then((res) => res.json())
      .then((data) => {
        if (data) {
          setCabinetInfo({
            cabinetName: data.cabinetName || "Cabinet Pédiatrique",
            doctorName: data.doctorName || "Professeur",
          });
        }
      })
      .catch(() => {});
  }, []);

  const [isLoading, setIsLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [copiedField, setCopiedField] = useState(null);
  const [reviews, setReviews] = useState(INITIAL_REVIEWS);
  const [filterRating, setFilterRating] = useState(0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  // New review form state
  const [newReview, setNewReview] = useState({
    name: "",
    role: "Visiteur / Professionnel de santé",
    rating: 5,
    comment: "",
  });

  // Skeleton loading on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  // Auto slide carousel with pause-on-hover
  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [isPaused]);

  const handleCopy = (text, fieldName) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!newReview.name.trim() || !newReview.comment.trim()) return;

    const initials = newReview.name
      .trim()
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();

    const created = {
      id: Date.now(),
      name: newReview.name.trim(),
      role: newReview.role.trim() || "Utilisateur Web",
      avatar: initials || "US",
      rating: Number(newReview.rating),
      date: "Aujourd'hui",
      comment: newReview.comment.trim(),
      verified: true,
    };

    setReviews([created, ...reviews]);
    setNewReview({
      name: "",
      role: "Visiteur / Professionnel de santé",
      rating: 5,
      comment: "",
    });
    setFeedbackSuccess(true);
    setIsDialogOpen(false);
    setTimeout(() => setFeedbackSuccess(false), 4000);
  };

  const filteredReviews =
    filterRating === 0
      ? reviews
      : reviews.filter((r) => r.rating === filterRating);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[var(--color-50)] via-white to-[var(--color-100)] py-4 px-4 sm:px-6 lg:px-10 text-gray-800">
      {/* ======================================================== */}
      {/* 0. STANDALONE TOP NAVIGATION BAR */}
      {/* ======================================================== */}
      <header className="max-w-7xl mx-auto mb-8 p-4 rounded-2xl bg-white/80 backdrop-blur-md border border-[var(--color-200)] shadow-md flex items-center justify-between sticky top-4 z-40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--color-500)] to-[var(--color-700)] flex items-center justify-center text-white shadow-md">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
              {cabinetInfo.cabinetName || "Cabinet Pédiatrique"}
            </h2>
            <p className="text-xs text-[var(--color-600)] font-semibold">
              {cabinetInfo.doctorName || "Professeur"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => router.push("/Accueill")}
            className="bg-[var(--color-600)] hover:bg-[var(--color-700)] text-white rounded-xl font-semibold shadow-md flex items-center gap-2 text-xs sm:text-sm px-4 py-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span className="hidden sm:inline">Accéder à</span> l'Application
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* AI ASSISTANT BADGE (top section only) */}

      <div className="max-w-7xl mx-auto space-y-16">
        {/* ======================================================== */}
        {/* 1. HERO HEADER SECTION WITH TEST APP CTA */}
        {/* ======================================================== */}
        <motion.section
          variants={fadeInUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }}
          className="relative text-center space-y-6 pt-2 pb-6 overflow-hidden"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-100)] border border-[var(--color-300)] text-[var(--color-700)] text-sm font-semibold shadow-sm">
            <Sparkles className="w-4 h-4 text-[var(--color-600)] animate-spin-slow" />
            <span>Plateforme Médicale Pédiatrique & Système de Gestion</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight max-w-4xl mx-auto leading-tight">
            {cabinetInfo.cabinetName || "Cabinet Pédiatrique"}{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--color-600)] to-[var(--color-400)]">
              {cabinetInfo.doctorName || "Professeur"}
            </span>
          </h1>

          <p className="text-base sm:text-lg text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Application médicale complète conçue pour digitaliser l'ensemble des
            processus cliniques et financiers du cabinet pédiatrique :
            consultations, constantes vitales, ordonnances normalisées, bilans,
            suivi vaccinal, versements &amp; paiements patients, gestion des
            dépenses, bénéfice net et statistiques avancées.
          </p>

          {/* PRIMARY CTA BUTTON: TESTER L'APPLICATION */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              onClick={() => router.push("/Accueill")}
              className="px-8 py-6 text-base sm:text-lg font-bold rounded-2xl bg-gradient-to-r from-[var(--color-600)] to-[var(--color-500)] hover:from-[var(--color-700)] hover:to-[var(--color-600)] text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center gap-3 cursor-pointer group"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>Tester l'Application</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 shadow-sm">
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              Mode Web & Cloud Ready
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 shadow-sm">
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              Neon PostgreSQL Database
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 shadow-sm">
              <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
              Sécurité & Impression A4
            </span>
          </div>
        </motion.section>

        {/* ======================================================== */}
        {/* 2. INTERACTIVE CAROUSEL SHOWCASE */}
        {/* ======================================================== */}
        <motion.section
          variants={fadeInUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }}
          className="space-y-6"
        >
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-[var(--color-200)] pb-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
                <Layers className="w-6 h-6 text-[var(--color-600)]" />
                Galerie & Fonctionnalités Clés
              </h2>
              <p className="text-sm text-gray-500">
                Découvrez les modules principaux intégrés dans le système
              </p>
            </div>

            {/* Carousel Navigation Buttons & Counter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-500 mr-1 hidden sm:inline">
                {currentSlide + 1} / {CAROUSEL_SLIDES.length}
              </span>
              <Button
                variant="outline"
                size="icon"
                onClick={() =>
                  setCurrentSlide((prev) =>
                    prev === 0 ? CAROUSEL_SLIDES.length - 1 : prev - 1,
                  )
                }
                className="h-9 w-9 rounded-full border-gray-300 hover:bg-[var(--color-100)] text-gray-700 cursor-pointer"
                title="Diapositive précédente"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() =>
                  setCurrentSlide((prev) => (prev + 1) % CAROUSEL_SLIDES.length)
                }
                className="h-9 w-9 rounded-full border-gray-300 hover:bg-[var(--color-100)] text-gray-700 cursor-pointer"
                title="Diapositive suivante"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {isLoading ? (
            <Card className="p-8 border border-gray-200">
              <div className="space-y-4">
                <Skeleton className="h-8 w-1/3" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-64 w-full rounded-xl" />
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Main Carousel Card */}
              <div
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
                className="relative overflow-hidden rounded-2xl border border-[var(--color-200)] bg-white shadow-xl"
              >
                <AnimatePresence mode="wait">
                  {CAROUSEL_SLIDES.map((slide, index) => {
                    if (index !== currentSlide) return null;
                    const Icon = slide.icon;

                    return (
                      <motion.div
                        key={slide.id}
                        initial={{ opacity: 0, x: 40 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -40 }}
                        transition={{ duration: 0.4, ease: "easeInOut" }}
                        className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]"
                      >
                        {/* Left: Info details */}
                        <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-6 bg-white">
                          <div className="space-y-4">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[var(--color-100)] text-[var(--color-700)]">
                              <Icon className="w-3.5 h-3.5" />
                              {slide.badge}
                            </div>

                            <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-tight">
                              {slide.title}
                            </h3>

                            <h4 className="text-sm sm:text-base font-semibold text-[var(--color-600)]">
                              {slide.subtitle}
                            </h4>

                            <p className="text-gray-600 text-sm leading-relaxed">
                              {slide.desc}
                            </p>
                          </div>

                          {/* Slide Indicators & Actions */}
                          <div className="space-y-4 pt-4 border-t border-gray-100">
                            <div className="flex items-center justify-between">
                              {/* Dots navigation */}
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {CAROUSEL_SLIDES.map((_, i) => (
                                  <button
                                    key={i}
                                    onClick={() => setCurrentSlide(i)}
                                    className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                                      i === currentSlide
                                        ? "w-6 bg-[var(--color-600)]"
                                        : "w-2 bg-gray-200 hover:bg-gray-300"
                                    }`}
                                    aria-label={`Aller au slide ${i + 1}`}
                                  />
                                ))}
                              </div>

                              <span className="text-xs font-medium text-gray-400">
                                {currentSlide + 1} / {CAROUSEL_SLIDES.length}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <Button
                                onClick={() => router.push(slide.link || "/Accueill")}
                                className="flex-1 bg-[var(--color-600)] hover:bg-[var(--color-700)] text-white text-xs sm:text-sm font-semibold rounded-xl h-10 shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-white" />
                                <span>{slide.linkLabel || "Tester ce module"}</span>
                              </Button>
                              <Button
                                variant="outline"
                                onClick={() => setPreviewImage(slide)}
                                className="rounded-xl h-10 px-3 text-xs text-gray-700 hover:bg-gray-50 border-gray-200 flex items-center gap-1.5 cursor-pointer"
                                title="Agrandir la capture d'écran"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Agrandir</span>
                              </Button>
                            </div>
                          </div>
                        </div>

                        {/* Mobile Prev/Next bar */}
                        <div className="flex items-center justify-center pb-2 md:hidden">
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() =>
                              setCurrentSlide((prev) =>
                                prev === 0 ? CAROUSEL_SLIDES.length - 1 : prev - 1,
                              )
                            }
                            className="h-9 w-9 mx-2 rounded-full border-gray-300 hover:bg-[var(--color-100)] text-gray-700 cursor-pointer"
                            title="Diapositive précédente"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() =>
                              setCurrentSlide((prev) => (prev + 1) % CAROUSEL_SLIDES.length)
                            }
                            className="h-9 w-9 rounded-full border-gray-300 hover:bg-[var(--color-100)] text-gray-700 cursor-pointer"
                            title="Diapositive suivante"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        </div>

                        {/* Right: Real Application Screenshot Showcase */}
                        <div
                          className={`lg:col-span-7 bg-gradient-to-br ${slide.color} p-4 sm:p-6 lg:p-8 flex items-center justify-center relative overflow-hidden`}
                        >
                          {/* Background decorative elements */}
                          <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-white/10 blur-xl pointer-events-none" />
                          <div className="absolute -bottom-10 -left-10 w-48 h-48 rounded-full bg-black/10 blur-xl pointer-events-none" />

                          {/* App Window Frame Mockup */}
                          <div className="relative z-10 w-full max-w-2xl bg-gray-900 rounded-xl shadow-2xl border border-white/25 overflow-hidden group flex flex-col">
                            {/* Window Header Bar */}
                            <div className="flex items-center justify-between px-3.5 py-2.5 bg-gray-900 text-white text-xs border-b border-gray-800 select-none">
                              <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1.5">
                                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                </div>
                                <span className="text-[11px] font-medium text-gray-300 ml-2 hidden sm:inline">
                                  Cabinet Pédiatrique • {slide.badge}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-gray-400 font-mono hidden sm:inline">
                                  {slide.image ? `public${slide.image}` : `Module • ${slide.link}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setPreviewImage(slide)}
                                  className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                                  title="Agrandir l'aperçu"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Screenshot Image or Interactive UI Mockup Container */}
                            <div
                              onClick={() => setPreviewImage(slide)}
                              className="relative aspect-[16/10] w-full bg-gray-950 overflow-hidden cursor-pointer"
                            >
                              {slide.image ? (
                                <img
                                  src={slide.image}
                                  alt={slide.title}
                                  className="w-full h-full object-contain object-top transition-transform duration-500 group-hover:scale-[1.02]"
                                />
                              ) : (
                                <SlideMockupPreview type={slide.mockup} />
                              )}

                              {/* Hover Action Badge */}
                              <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-[1px]">
                                <span className="px-3.5 py-2 rounded-xl bg-gray-900/90 text-white text-xs font-semibold shadow-xl border border-white/20 flex items-center gap-2">
                                  <ExternalLink className="w-4 h-4" />
                                  Cliquer pour voir en plein écran
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          )}
        </motion.section>

        {/* ======================================================== */}
        {/* 3. CORE FEATURES GRID */}
        {/* ======================================================== */}
        <motion.section
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.15 }}
          className="space-y-6"
        >
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Architecture & Atouts Techniques
            </h2>
            <p className="text-sm text-gray-600">
              Des technologies de pointe garantissant rapidité, ergonomie et
              sécurité
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading
              ? Array.from({ length: FEATURES.length }).map((_, i) => (
                  <Card key={i} className="p-6">
                    <Skeleton className="h-10 w-10 rounded-xl mb-4" />
                    <Skeleton className="h-5 w-3/4 mb-2" />
                    <Skeleton className="h-12 w-full" />
                  </Card>
                ))
              : FEATURES.map((feat, i) => {
                  const Icon = feat.icon;
                  return (
                    <motion.div key={i} variants={fadeInUp}>
                      <Card className="h-full border border-gray-200 hover:border-[var(--color-300)] hover:shadow-lg transition-all duration-300 group bg-white/80 backdrop-blur-sm">
                        <CardHeader className="space-y-3">
                          <div className="p-3 rounded-xl bg-[var(--color-100)] text-[var(--color-600)] w-fit group-hover:bg-[var(--color-600)] group-hover:text-white transition-colors duration-300 shadow-sm">
                            <Icon className="w-6 h-6" />
                          </div>
                          <CardTitle className="text-lg font-bold text-gray-900">
                            {feat.title}
                          </CardTitle>
                          <CardDescription className="text-sm text-gray-600 leading-relaxed">
                            {feat.desc}
                          </CardDescription>
                        </CardHeader>
                      </Card>
                    </motion.div>
                  );
                })}
          </div>
        </motion.section>

        {/* ======================================================== */}
        {/* 4. DEVELOPER PROFILE SECTION */}
        {/* ======================================================== */}
        <motion.section
          variants={fadeInUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.2 }}
          className="space-y-6"
        >
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-100)] text-[var(--color-700)]">
              <Code2 className="w-3.5 h-3.5" />
              <span>Ingénierie & Développement</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Informations du Développeur
            </h2>
            <p className="text-sm text-gray-600">
              Conception, réalisation et maintenance logicielle
            </p>
          </div>

          <Card className="border border-[var(--color-200)] shadow-xl overflow-hidden bg-white">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Dev Info Column */}
              <div className="lg:col-span-5 bg-gradient-to-br from-[var(--color-700)] to-[var(--color-900)] p-8 sm:p-10 text-white flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-3xl font-bold shadow-inner">
                    MS
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white">
                      Mossaab SDJ
                    </h3>
                    <p className="text-sm text-[var(--color-200)] font-medium">
                      Mossaab Saad Djaballah
                    </p>
                    <p className="text-xs text-white/70 mt-1">
                      Full-Stack Software Engineer & Medical Systems Architect
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-white/10 text-xs">
                  <div className="flex items-center gap-2 text-white/80">
                    <MapPin className="w-4 h-4 text-[var(--color-300)] flex-shrink-0" />
                    <span>Algérie / Skikda</span>
                  </div>
                  <div className="flex items-center gap-2 text-white/80">
                    <Phone className="w-4 h-4 text-[var(--color-300)] flex-shrink-0" />
                    <span>+213 (0) 556 27 03 94</span>
                  </div>
                  <div className="flex items-center gap-2 text-white/80">
                    <Mail className="w-4 h-4 text-[var(--color-300)] flex-shrink-0" />
                    <span>saadsdj0@gmail.com</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2">
                  {[
                    "Next.js",
                    "React",
                    "Tailwind CSS",
                    "PostgreSQL",
                    "Neon DB",
                    "Prisma",
                    "Framer Motion",
                    "Electron",
                  ].map((tech) => (
                    <span
                      key={tech}
                      className="px-2.5 py-0.5 rounded-md bg-white/15 text-[11px] font-medium text-white/90"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              {/* Dev Contact Action Cards Column */}
              <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <h4 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-[var(--color-600)]" />
                    Coordonnées Directes & Support
                  </h4>
                  <p className="text-sm text-gray-600">
                    Pour toute assistance technique, personnalisation de modules
                    ou développement de fonctionnalités spécifiques pour votre
                    cabinet, vous pouvez contacter directement le développeur :
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Phone Contact Card */}
                  <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 hover:bg-white hover:border-[var(--color-300)] hover:shadow-md transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700">
                        <Phone className="w-5 h-5" />
                      </div>
                      <button
                        onClick={() => handleCopy("0556270394", "phone")}
                        className="text-xs text-gray-500 hover:text-gray-800 flex items-center gap-1 font-medium"
                        title="Copier le numéro"
                      >
                        {copiedField === "phone" ? (
                          <span className="text-emerald-600 flex items-center gap-0.5 font-bold">
                            <Check className="w-3 h-3" /> Copié !
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5">
                            <Copy className="w-3 h-3" /> Copier
                          </span>
                        )}
                      </button>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500 font-medium">
                        Téléphone direct
                      </div>
                      <a
                        href="tel:0556270394"
                        className="text-base font-bold text-gray-900 hover:text-[var(--color-600)] transition-colors"
                      >
                        0556 27 03 94
                      </a>
                    </div>
                  </div>

                  {/* Email Contact Card */}
                  <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 hover:bg-white hover:border-[var(--color-300)] hover:shadow-md transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="p-2 rounded-lg bg-blue-100 text-blue-700">
                        <Mail className="w-5 h-5" />
                      </div>
                      <button
                        onClick={() =>
                          handleCopy("saadsdj0@gmail.com", "email")
                        }
                        className="text-xs text-gray-500 hover:text-gray-800 flex items-center gap-1 font-medium"
                        title="Copier l'email"
                      >
                        {copiedField === "email" ? (
                          <span className="text-blue-600 flex items-center gap-0.5 font-bold">
                            <Check className="w-3 h-3" /> Copié !
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5">
                            <Copy className="w-3 h-3" /> Copier
                          </span>
                        )}
                      </button>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500 font-medium">
                        Email professionnel
                      </div>
                      <a
                        href="mailto:saadsdj0@gmail.com"
                        className="text-sm font-bold text-gray-900 hover:text-[var(--color-600)] transition-colors truncate block"
                      >
                        saadsdj0@gmail.com
                      </a>
                    </div>
                  </div>

                  {/* Location Card */}
                  <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 space-y-1">
                    <div className="p-2 rounded-lg bg-purple-100 text-purple-700 w-fit mb-2">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div className="text-xs text-gray-500 font-medium">
                      Localisation
                    </div>
                    <div className="text-sm font-bold text-gray-900">
                      Algérie / Skikda
                    </div>
                  </div>

                  {/* Availability Card */}
                  <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/70 space-y-1">
                    <div className="p-2 rounded-lg bg-amber-100 text-amber-700 w-fit mb-2">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="text-xs text-gray-500 font-medium">
                      Disponibilité
                    </div>
                    <div className="text-sm font-bold text-gray-900">
                      Support technique & Mises à jour
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </motion.section>

        {/* ======================================================== */}
        {/* 5. REVIEWS & FEEDBACKS SECTION */}
        {/* ======================================================== */}
        <motion.section
          variants={fadeInUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, amount: 0.15 }}
          className="space-y-8"
        >
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 border-b border-[var(--color-200)] pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-800 mb-2">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                <span>Retours d'Expérience & Avis</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Avis & Témoignages
              </h2>
              <p className="text-sm text-gray-600">
                Découvrez les retours des praticiens et laissez votre propre
                évaluation
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Rating Filter Buttons */}
              <div className="flex items-center bg-gray-100 p-1 rounded-xl text-xs font-semibold">
                <button
                  onClick={() => setFilterRating(0)}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    filterRating === 0
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Tous ({reviews.length})
                </button>
                <button
                  onClick={() => setFilterRating(5)}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                    filterRating === 5
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  5 <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                </button>
              </div>

              {/* Add Feedback Button */}
              <Button
                onClick={() => setIsDialogOpen(true)}
                className="bg-[var(--color-600)] hover:bg-[var(--color-700)] text-white flex items-center gap-2 rounded-xl shadow-md cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Donner mon avis
              </Button>
            </div>
          </div>

          {/* Feedback Success Notification */}
          {feedbackSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-2 shadow-sm"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              Merci pour votre précieux retour ! Votre avis a été publié avec
              succès.
            </motion.div>
          )}

          {/* Reviews Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading
              ? Array.from({ length: 3 }).map((_, i) => (
                  <Card key={i} className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <Skeleton className="w-10 h-10 rounded-full" />
                      <div className="space-y-1">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-36" />
                      </div>
                    </div>
                    <Skeleton className="h-16 w-full" />
                  </Card>
                ))
              : filteredReviews.map((rev) => (
                  <motion.div
                    key={rev.id}
                    variants={fadeInUp}
                    layout
                    className="h-full"
                  >
                    <Card className="h-full flex flex-col justify-between border border-gray-200 bg-white hover:shadow-lg transition-all duration-300">
                      <CardHeader className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-[var(--color-100)] text-[var(--color-700)] font-bold flex items-center justify-center text-sm shadow-sm">
                              {rev.avatar}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                                {rev.name}
                                {rev.verified && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                                )}
                              </div>
                              <div className="text-xs text-gray-500 line-clamp-1">
                                {rev.role}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Stars */}
                        <div className="flex items-center gap-1">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-4 h-4 ${
                                i < rev.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-gray-300"
                              }`}
                            />
                          ))}
                          <span className="text-xs font-bold text-gray-700 ml-1.5">
                            {rev.rating}.0
                          </span>
                        </div>

                        <p className="text-sm text-gray-700 leading-relaxed italic">
                          "{rev.comment}"
                        </p>
                      </CardHeader>

                      <CardFooter className="pt-0 text-xs text-gray-400 font-medium flex items-center justify-between border-t border-gray-50 mt-4 pt-3">
                        <span>Publié le {rev.date}</span>
                        <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                          <ThumbsUp className="w-3 h-3" /> Recommandé
                        </span>
                      </CardFooter>
                    </Card>
                  </motion.div>
                ))}
          </div>
        </motion.section>

        {/* ======================================================== */}
        {/* 6. DIALOG MODAL FOR SUBMITTING FEEDBACK */}
        {/* ======================================================== */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="sm:max-w-[500px] rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-[var(--color-700)] flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[var(--color-600)]" />
                Partagez votre avis sur l'application
              </DialogTitle>
              <DialogDescription className="text-sm text-gray-600">
                Vos commentaires permettent d'améliorer continuellement
                l'expérience d'utilisation du cabinet.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleReviewSubmit} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">
                  Votre Nom & Prénom *
                </label>
                <Input
                  required
                  placeholder="Ex: Dr. Ahmed S."
                  value={newReview.name}
                  onChange={(e) =>
                    setNewReview({ ...newReview, name: e.target.value })
                  }
                  className="rounded-xl border-gray-300 focus:ring-2 focus:ring-[var(--color-500)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">
                  Votre Rôle ou Titre
                </label>
                <Input
                  placeholder="Ex: Médecin Pédiatre / Secrétaire / Visiteur"
                  value={newReview.role}
                  onChange={(e) =>
                    setNewReview({ ...newReview, role: e.target.value })
                  }
                  className="rounded-xl border-gray-300 focus:ring-2 focus:ring-[var(--color-500)]"
                />
              </div>

              {/* Star Rating Picker */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">
                  Votre Note Globale *
                </label>
                <div className="flex items-center gap-2 py-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() =>
                        setNewReview({ ...newReview, rating: star })
                      }
                      className="p-1 hover:scale-125 transition-transform"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= newReview.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-gray-300"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-sm font-bold text-gray-700 ml-2">
                    {newReview.rating} / 5 étoiles
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">
                  Votre Commentaire / Avis *
                </label>
                <Textarea
                  required
                  rows={4}
                  placeholder="Partagez vos impressions sur la rapidité, l'ergonomie, l'impression ou les fonctionnalités..."
                  value={newReview.comment}
                  onChange={(e) =>
                    setNewReview({ ...newReview, comment: e.target.value })
                  }
                  className="rounded-xl border-gray-300 focus:ring-2 focus:ring-[var(--color-500)]"
                />
              </div>

              <DialogFooter className="mt-6 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  className="rounded-xl"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  className="bg-[var(--color-600)] hover:bg-[var(--color-700)] text-white rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Publier l'avis
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ======================================================== */}
        {/* LIGHTBOX MODAL FOR REAL APPLICATION SCREENSHOTS */}
        {/* ======================================================== */}
        <Dialog
          open={!!previewImage}
          onOpenChange={(open) => !open && setPreviewImage(null)}
        >
          <DialogContent className="max-w-5xl w-[95vw] max-h-[92vh] p-4 sm:p-6 overflow-hidden flex flex-col bg-white/95 backdrop-blur-xl border border-gray-200 shadow-2xl">
            <DialogHeader className="pb-3 border-b border-gray-100 flex-shrink-0">
              <div className="space-y-1 pr-6">
                <DialogTitle className="text-lg sm:text-xl font-bold flex items-center gap-2 text-gray-900">
                  <Sparkles className="w-5 h-5 text-[var(--color-600)]" />
                  {previewImage?.title}
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm text-gray-600">
                  {previewImage?.subtitle} — {previewImage?.desc}
                </DialogDescription>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-auto rounded-xl border border-gray-200 mt-3 bg-slate-950 flex items-center justify-center p-1 sm:p-2">
              {previewImage &&
                (previewImage.image ? (
                  <img
                    src={previewImage.image}
                    alt={previewImage.title}
                    className="w-full h-auto max-h-[72vh] object-contain rounded-lg shadow-lg"
                  />
                ) : (
                  <div className="w-full aspect-[16/10] max-h-[72vh] rounded-lg overflow-hidden shadow-lg">
                    <SlideMockupPreview type={previewImage.mockup} />
                  </div>
                ))}
            </div>

            <DialogFooter className="pt-3 border-t border-gray-100 flex flex-row items-center justify-between sm:justify-between">
              <div className="text-xs text-gray-500 flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
                {previewImage?.image ? "Capture d'écran réelle 1080p" : "Aperçu interactif du module"}
              </div>
              <div className="flex items-center gap-2">
                {previewImage?.link && (
                  <Button
                    onClick={() => {
                      const link = previewImage.link;
                      setPreviewImage(null);
                      router.push(link);
                    }}
                    size="sm"
                    className="bg-[var(--color-600)] hover:bg-[var(--color-700)] text-white text-xs gap-1.5 cursor-pointer"
                  >
                    <span>{previewImage.linkLabel || "Ouvrir le module"}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewImage(null)}
                  className="text-xs cursor-pointer"
                >
                  Fermer
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}