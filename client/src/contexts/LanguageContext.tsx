import React, { createContext, useContext, useState, useEffect } from 'react';

type Language = 'en' | 'pt' | 'es';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const translations = {
  en: {
    // Header
    'header.title': 'ZCASH PFP GENERATOR',
    'header.subtitle': 'Community Identity',
    'tab.generator': 'GENERATOR',
    'tab.ledger': 'LEDGER',
    
    // Archetype Section
    'section.archetype': 'ARCHETYPE',
    'archetype.cypherpunk': 'CYPHERPUNK',
    'archetype.cypherpunk.desc': 'High-tech low-life aesthetic. Privacy first.',
    'archetype.coredev': 'CORE DEV',
    'archetype.coredev.desc': 'Minimalist and pragmatic.',
    'archetype.activist': 'ACTIVIST',
    'archetype.activist.desc': 'Bold, outspoken, street-art vibe.',
    'archetype.nodeoperator': 'NODE OPERATOR',
    'archetype.nodeoperator.desc': 'Industrial, hardware-focused, gritty.',
    'archetype.zcashmaxi': 'ZCASH MAXI',
    'archetype.zcashmaxi.desc': 'Clean, corporate, sharp look.',
    'archetype.zebra': 'ZEBRA',
    'archetype.zebra.desc': 'Random zebra face avatars with varied styles.',
    'archetype.zepe': 'ZEPE',
    'archetype.zepe.desc': 'The official ZEPE mascot character.',
    
    // Physiognomy Section
    'section.physiognomy': 'PHYSIOGNOMY',
    'physiognomy.gender': 'GENDER',
    'physiognomy.gender.male': 'Male',
    'physiognomy.gender.female': 'Female',
    'physiognomy.hairstyle': 'HAIR STYLE',
    'physiognomy.hairstyle.shortcrop': 'Short Crop',
    'physiognomy.hairstyle.undercut': 'Undercut',
    'physiognomy.hairstyle.longhair': 'Long Hair',
    'physiognomy.hairstyle.bald': 'Bald / Shaved',
    'physiognomy.hairstyle.dreadlocks': 'Dreadlocks',
    'physiognomy.hairstyle.mohawk': 'Cyber Mohawk',
    'physiognomy.hairstyle.bob': 'Bob Cut',
    'physiognomy.facialhair': 'FACIAL HAIR',
    'physiognomy.facialhair.clean': 'Clean Shaven',
    'physiognomy.facialhair.stubble': 'Heavy Stubble',
    'physiognomy.facialhair.beard': 'Full Beard',
    'physiognomy.facialhair.mustache': 'Mustache',
    'physiognomy.skintone': 'SKIN TONE',
    'physiognomy.skintone.light': 'Light',
    'physiognomy.skintone.medium': 'Medium',
    'physiognomy.skintone.dark': 'Dark',
    'physiognomy.skintone.pale': 'Pale',
    'physiognomy.glasses': 'Glasses',
    
    // Face Direction
    'facedirection.title': 'FACE DIRECTION',
    'facedirection.left': 'Left',
    'facedirection.center': 'Center',
    'facedirection.right': 'Right',
    
    // T-Shirt Color
    'tshirt.title': 'T-SHIRT COLOR',
    'tshirt.black': 'BLACK',
    'tshirt.white': 'WHITE',
    'tshirt.gray': 'GRAY',
    'tshirt.navy': 'NAVY',
    'tshirt.zcash': 'ZCASH',
    'tshirt.green': 'GREEN',
    
    // Terminal Alias
    'terminal.title': 'TERMINAL ALIAS',
    'terminal.placeholder': 'username',
    'terminal.yours': 'YOURS',
    'terminal.global': 'GLOBAL',
    
    // Buttons
    'button.generate': 'GENERATE NEW IDENTITY',
    'button.edit': 'EDIT AVATAR',
    'button.delete': 'Delete',
    'button.deleteselected': 'Delete Selected',
    
    // Edit Section
    'edit.title': 'EDIT AVATAR',
    'edit.unlocked': 'UNLOCKED',
    'edit.editing': 'EDITING THIS AVATAR',
    'edit.description': 'Modifications applied to this exact avatar. Choose your badge after editing.',
    'edit.placeholder': 'e.g. "add earrings", "change t-shirt to leather jacket", "add a scar on the cheek"',
    'edit.note': 'Only face, hair, expression, clothing, and accessory changes are allowed. Choose your badge after editing.',
    
    // Your Identities
    'identities.title': 'YOUR IDENTITIES',
    'identities.empty': 'No avatars generated yet',
  },
  pt: {
    // Header
    'header.title': 'GERADOR DE PFP ZCASH',
    'header.subtitle': 'Identidade da Comunidade',
    'tab.generator': 'GERADOR',
    'tab.ledger': 'REGISTRO',
    
    // Archetype Section
    'section.archetype': 'ARQUÉTIPO',
    'archetype.cypherpunk': 'CYPHERPUNK',
    'archetype.cypherpunk.desc': 'Estética high-tech low-life. Privacidade em primeiro lugar.',
    'archetype.coredev': 'CORE DEV',
    'archetype.coredev.desc': 'Minimalista e pragmático.',
    'archetype.activist': 'ATIVISTA',
    'archetype.activist.desc': 'Ousado, direto, vibe de arte de rua.',
    'archetype.nodeoperator': 'OPERADOR DE NÓ',
    'archetype.nodeoperator.desc': 'Industrial, focado em hardware, rústico.',
    'archetype.zcashmaxi': 'ZCASH MAXI',
    'archetype.zcashmaxi.desc': 'Visual limpo, corporativo e afiado.',
    'archetype.zebra': 'ZEBRA',
    'archetype.zebra.desc': 'Avatares aleatórios de zebra com estilos variados.',
    'archetype.zepe': 'ZEPE',
    'archetype.zepe.desc': 'O mascote oficial ZEPE.',
    
    // Physiognomy Section
    'section.physiognomy': 'FISIONOMIA',
    'physiognomy.gender': 'GÊNERO',
    'physiognomy.gender.male': 'Masculino',
    'physiognomy.gender.female': 'Feminino',
    'physiognomy.hairstyle': 'ESTILO DE CABELO',
    'physiognomy.hairstyle.shortcrop': 'Curto',
    'physiognomy.hairstyle.undercut': 'Undercut',
    'physiognomy.hairstyle.longhair': 'Cabelo Longo',
    'physiognomy.hairstyle.bald': 'Careca / Raspado',
    'physiognomy.hairstyle.dreadlocks': 'Dreadlocks',
    'physiognomy.hairstyle.mohawk': 'Moicano Cyber',
    'physiognomy.hairstyle.bob': 'Chanel',
    'physiognomy.facialhair': 'BARBA',
    'physiognomy.facialhair.clean': 'Sem Barba',
    'physiognomy.facialhair.stubble': 'Por Fazer',
    'physiognomy.facialhair.beard': 'Barba Completa',
    'physiognomy.facialhair.mustache': 'Bigode',
    'physiognomy.skintone': 'TOM DE PELE',
    'physiognomy.skintone.light': 'Claro',
    'physiognomy.skintone.medium': 'Médio',
    'physiognomy.skintone.dark': 'Escuro',
    'physiognomy.skintone.pale': 'Pálido',
    'physiognomy.glasses': 'Óculos',
    
    // Face Direction
    'facedirection.title': 'DIREÇÃO DO ROSTO',
    'facedirection.left': 'Esquerda',
    'facedirection.center': 'Centro',
    'facedirection.right': 'Direita',
    
    // T-Shirt Color
    'tshirt.title': 'COR DA CAMISETA',
    'tshirt.black': 'PRETO',
    'tshirt.white': 'BRANCO',
    'tshirt.gray': 'CINZA',
    'tshirt.navy': 'MARINHO',
    'tshirt.zcash': 'ZCASH',
    'tshirt.green': 'VERDE',
    
    // Terminal Alias
    'terminal.title': 'APELIDO DO TERMINAL',
    'terminal.placeholder': 'usuário',
    'terminal.yours': 'SEUS',
    'terminal.global': 'GLOBAL',
    
    // Buttons
    'button.generate': 'GERAR NOVA IDENTIDADE',
    'button.edit': 'EDITAR AVATAR',
    'button.delete': 'Deletar',
    'button.deleteselected': 'Deletar Selecionados',
    
    // Edit Section
    'edit.title': 'EDITAR AVATAR',
    'edit.unlocked': 'DESBLOQUEADO',
    'edit.editing': 'EDITANDO ESTE AVATAR',
    'edit.description': 'Modificações aplicadas a este avatar específico. Escolha seu badge após editar.',
    'edit.placeholder': 'ex: "adicionar brincos", "mudar camiseta para jaqueta de couro", "adicionar cicatriz no rosto"',
    'edit.note': 'Apenas mudanças de rosto, cabelo, expressão, roupa e acessórios são permitidas. Escolha seu badge após editar.',
    
    // Your Identities
    'identities.title': 'SUAS IDENTIDADES',
    'identities.empty': 'Nenhum avatar gerado ainda',
  },
  es: {
    // Header
    'header.title': 'GENERADOR DE PFP ZCASH',
    'header.subtitle': 'Identidad de la Comunidad',
    'tab.generator': 'GENERADOR',
    'tab.ledger': 'REGISTRO',
    
    // Archetype Section
    'section.archetype': 'ARQUETIPO',
    'archetype.cypherpunk': 'CYPHERPUNK',
    'archetype.cypherpunk.desc': 'Estética high-tech low-life. Privacidad primero.',
    'archetype.coredev': 'CORE DEV',
    'archetype.coredev.desc': 'Minimalista y pragmático.',
    'archetype.activist': 'ACTIVISTA',
    'archetype.activist.desc': 'Audaz, directo, vibra de arte callejero.',
    'archetype.nodeoperator': 'OPERADOR DE NODO',
    'archetype.nodeoperator.desc': 'Industrial, enfocado en hardware, rústico.',
    'archetype.zcashmaxi': 'ZCASH MAXI',
    'archetype.zcashmaxi.desc': 'Look limpio, corporativo y afilado.',
    'archetype.zebra': 'ZEBRA',
    'archetype.zebra.desc': 'Avatares aleatorios de cebra con estilos variados.',
    'archetype.zepe': 'ZEPE',
    'archetype.zepe.desc': 'La mascota oficial ZEPE.',
    
    // Physiognomy Section
    'section.physiognomy': 'FISIONOMÍA',
    'physiognomy.gender': 'GÉNERO',
    'physiognomy.gender.male': 'Masculino',
    'physiognomy.gender.female': 'Femenino',
    'physiognomy.hairstyle': 'ESTILO DE CABELLO',
    'physiognomy.hairstyle.shortcrop': 'Corto',
    'physiognomy.hairstyle.undercut': 'Undercut',
    'physiognomy.hairstyle.longhair': 'Cabello Largo',
    'physiognomy.hairstyle.bald': 'Calvo / Rapado',
    'physiognomy.hairstyle.dreadlocks': 'Dreadlocks',
    'physiognomy.hairstyle.mohawk': 'Mohawk Cyber',
    'physiognomy.hairstyle.bob': 'Bob',
    'physiognomy.facialhair': 'VELLO FACIAL',
    'physiognomy.facialhair.clean': 'Afeitado',
    'physiognomy.facialhair.stubble': 'Barba de Días',
    'physiognomy.facialhair.beard': 'Barba Completa',
    'physiognomy.facialhair.mustache': 'Bigote',
    'physiognomy.skintone': 'TONO DE PIEL',
    'physiognomy.skintone.light': 'Claro',
    'physiognomy.skintone.medium': 'Medio',
    'physiognomy.skintone.dark': 'Oscuro',
    'physiognomy.skintone.pale': 'Pálido',
    'physiognomy.glasses': 'Gafas',
    
    // Face Direction
    'facedirection.title': 'DIRECCIÓN DEL ROSTRO',
    'facedirection.left': 'Izquierda',
    'facedirection.center': 'Centro',
    'facedirection.right': 'Derecha',
    
    // T-Shirt Color
    'tshirt.title': 'COLOR DE CAMISETA',
    'tshirt.black': 'NEGRO',
    'tshirt.white': 'BLANCO',
    'tshirt.gray': 'GRIS',
    'tshirt.navy': 'MARINO',
    'tshirt.zcash': 'ZCASH',
    'tshirt.green': 'VERDE',
    
    // Terminal Alias
    'terminal.title': 'ALIAS DE TERMINAL',
    'terminal.placeholder': 'usuario',
    'terminal.yours': 'TUYOS',
    'terminal.global': 'GLOBAL',
    
    // Buttons
    'button.generate': 'GENERAR NUEVA IDENTIDAD',
    'button.edit': 'EDITAR AVATAR',
    'button.delete': 'Eliminar',
    'button.deleteselected': 'Eliminar Seleccionados',
    
    // Edit Section
    'edit.title': 'EDITAR AVATAR',
    'edit.unlocked': 'DESBLOQUEADO',
    'edit.editing': 'EDITANDO ESTE AVATAR',
    'edit.description': 'Modificaciones aplicadas a este avatar específico. Elige tu insignia después de editar.',
    'edit.placeholder': 'ej: "agregar aretes", "cambiar camiseta por chaqueta de cuero", "agregar cicatriz en la mejilla"',
    'edit.note': 'Solo se permiten cambios de rostro, cabello, expresión, ropa y accesorios. Elige tu insignia después de editar.',
    
    // Your Identities
    'identities.title': 'TUS IDENTIDADES',
    'identities.empty': 'No se han generado avatares aún',
  },
};

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('language');
    return (saved as Language) || 'en';
  });

  useEffect(() => {
    localStorage.setItem('language', language);
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const t = (key: string): string => {
    return translations[language][key as keyof typeof translations['en']] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
}
