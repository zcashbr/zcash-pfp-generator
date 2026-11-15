import React, { createContext, useContext, useState, useEffect } from 'react';

type Language = 'en' | 'pt' | 'es';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, any>) => string;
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
    'archetype.title': 'ARCHETYPE',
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
    'physiognomy.title': 'PHYSIOGNOMY',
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
    'physiognomy.hairstyle.longstraight': 'Long Straight',
    'physiognomy.hairstyle.wavy': 'Wavy',
    'physiognomy.hairstyle.curly': 'Curly',
    'physiognomy.hairstyle.pixie': 'Pixie Cut',
    'physiognomy.hairstyle.braids': 'Braids',
    'physiognomy.hairstyle.ponytail': 'Ponytail',
    'physiognomy.hairstyle.bangs': 'With Bangs',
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
    'physiognomy.makeup': 'MAKEUP',
    'physiognomy.makeup.natural': 'Natural',
    'physiognomy.makeup.subtle': 'Subtle',
    'physiognomy.makeup.bold': 'Bold',
    'physiognomy.makeup.cyber': 'Cyber',
    'physiognomy.makeup.smoky': 'Smoky Eye',
    'physiognomy.accessory': 'ACCESSORY',
    'physiognomy.accessory.none': 'None',
    'physiognomy.accessory.earrings': 'Hoop Earrings',
    'physiognomy.accessory.studs': 'Stud Earrings',
    'physiognomy.accessory.choker': 'Choker Necklace',
    'physiognomy.accessory.piercings': 'Nose Piercing',
    
    // Face Direction
    'facedirection.title': 'FACE DIRECTION',
    'facedirection.left': 'Left',
    'facedirection.center': 'Center',
    'facedirection.right': 'Right',
    
    // T-Shirt Color
    'tshirtcolor.title': 'T-SHIRT COLOR',
    'tshirt.title': 'T-SHIRT COLOR',
    'tshirt.black': 'BLACK',
    'tshirt.white': 'WHITE',
    'tshirt.gray': 'GRAY',
    'tshirt.navy': 'NAVY',
    'tshirt.zcash': 'ZCASH',
    'tshirt.green': 'GREEN',
    
    // Terminal Alias
    'terminalalias.title': 'TERMINAL ALIAS',
    'terminal.title': 'TERMINAL ALIAS',
    'terminal.placeholder': 'username',
    'terminal.yours': 'YOURS',
    'terminal.global': 'GLOBAL',
    
    // Buttons
    'buttons.generate': 'GENERATE NEW IDENTITY',
    'buttons.edit': 'EDIT AVATAR',
    'buttons.undo': 'UNDO',
    'buttons.download': 'DOWNLOAD PNG',
    'button.generate': 'GENERATE NEW IDENTITY',
    'button.edit': 'EDIT AVATAR',
    'button.undo': 'UNDO',
    'button.delete': 'Delete',
    'button.deleteselected': 'Delete Selected',
    
    // Edit Section
    'editavatar.title': 'EDIT AVATAR',
    'editavatar.unlocked': 'UNLOCKED',
    'editavatar.locked': '{count} MORE TO UNLOCK',
    'editavatar.editing': 'Editing this avatar',
    'editavatar.description': 'Modifications applied to this exact avatar. Choose your badge after editing.',
    'editavatar.inputlabel': 'Describe what to add or change',
    'editavatar.generatefirst': 'Generate an avatar first, then you can edit it here',
    'editavatar.unlockprompt': 'Generate your first avatar to unlock editing',
    'edit.title': 'EDIT AVATAR',
    'edit.unlocked': 'UNLOCKED',
    'edit.editing': 'EDITING THIS AVATAR',
    'edit.description': 'Modifications applied to this exact avatar. Choose your badge after editing.',
    'edit.placeholder': 'e.g. "add earrings", "change t-shirt to leather jacket", "add a scar on the cheek"',
    'edit.note': 'Only face, hair, expression, clothing, and accessory changes are allowed. Choose your badge after editing.',
    
    // Your Identities
    'youridentities.title': 'YOUR IDENTITIES',
    'youridentities.description': 'Click any avatar to load it and apply logos or make edits without generating a new one',
    'identities.title': 'YOUR IDENTITIES',
    'identities.empty': 'No avatars generated yet',
    
    // Choose Badge
    'choosebadge.title': 'CHOOSE YOUR BADGE',
    
    // Generating messages
    'generating.wait': 'AI generation may take 10-20 seconds',
    'generating.configure': 'Configure your identity and hit Generate',
    'generating.unique': 'Each avatar is unique and AI-generated',
    
    // Errors (keys sent by the server for limits and image-provider failures)
    'error.limit.burst': "Too many generations in a short time. Wait a minute and try again.",
    'error.limit.daily_ip': "You reached today's generation limit. Come back tomorrow.",
    'error.limit.daily_global': "The service reached today's generation limit. Come back tomorrow.",
    'error.limit.composite': "Too many logo changes in a short time. Wait a moment and try again.",
    'error.provider.quota': "The service reached today's generation limit. Come back tomorrow.",
    'error.provider.unavailable': "The image generator is unstable right now. Try again in a few moments.",
    'error.provider.rejected': "The image generator's content filter refused this request. Change the description and try again.",
  },
  pt: {
    // Header
    'header.title': 'GERADOR DE PFP ZCASH',
    'header.subtitle': 'Identidade da Comunidade',
    'tab.generator': 'GERADOR',
    'tab.ledger': 'REGISTRO',
    
    // Archetype Section
    'archetype.title': 'ARQUÉTIPO',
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
    'physiognomy.title': 'FISIONOMIA',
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
    'physiognomy.hairstyle.longstraight': 'Longo Liso',
    'physiognomy.hairstyle.wavy': 'Ondulado',
    'physiognomy.hairstyle.curly': 'Cacheado',
    'physiognomy.hairstyle.pixie': 'Pixie',
    'physiognomy.hairstyle.braids': 'Tranças',
    'physiognomy.hairstyle.ponytail': 'Rabo de Cavalo',
    'physiognomy.hairstyle.bangs': 'Com Franja',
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
    'physiognomy.makeup': 'MAQUIAGEM',
    'physiognomy.makeup.natural': 'Natural',
    'physiognomy.makeup.subtle': 'Sutil',
    'physiognomy.makeup.bold': 'Marcante',
    'physiognomy.makeup.cyber': 'Cyber',
    'physiognomy.makeup.smoky': 'Olho Esfumado',
    'physiognomy.accessory': 'ACESSÓRIO',
    'physiognomy.accessory.none': 'Nenhum',
    'physiognomy.accessory.earrings': 'Brincos de Argola',
    'physiognomy.accessory.studs': 'Brincos Pequenos',
    'physiognomy.accessory.choker': 'Gargantilha',
    'physiognomy.accessory.piercings': 'Piercing no Nariz',
    
    // Face Direction
    'facedirection.title': 'DIREÇÃO DO ROSTO',
    'facedirection.left': 'Esquerda',
    'facedirection.center': 'Centro',
    'facedirection.right': 'Direita',
    
    // T-Shirt Color
    'tshirtcolor.title': 'COR DA CAMISETA',
    'tshirt.title': 'COR DA CAMISETA',
    'tshirt.black': 'PRETO',
    'tshirt.white': 'BRANCO',
    'tshirt.gray': 'CINZA',
    'tshirt.navy': 'MARINHO',
    'tshirt.zcash': 'ZCASH',
    'tshirt.green': 'VERDE',
    
    // Terminal Alias
    'terminalalias.title': 'APELIDO DO TERMINAL',
    'terminal.title': 'APELIDO DO TERMINAL',
    'terminal.placeholder': 'usuário',
    'terminal.yours': 'SEUS',
    'terminal.global': 'GLOBAL',
    
    // Buttons
    'buttons.generate': 'GERAR NOVA IDENTIDADE',
    'buttons.edit': 'EDITAR AVATAR',
    'buttons.undo': 'DESFAZER',
    'buttons.download': 'BAIXAR PNG',
    'button.generate': 'GERAR NOVA IDENTIDADE',
    'button.edit': 'EDITAR AVATAR',
    'button.undo': 'DESFAZER',
    'button.delete': 'Deletar',
    'button.deleteselected': 'Deletar Selecionados',
    
    // Edit Section
    'editavatar.title': 'EDITAR AVATAR',
    'editavatar.unlocked': 'DESBLOQUEADO',
    'editavatar.locked': '{count} MAIS PARA DESBLOQUEAR',
    'editavatar.editing': 'Editando este avatar',
    'editavatar.description': 'Modificações aplicadas a este avatar específico. Escolha seu badge após editar.',
    'editavatar.inputlabel': 'Descreva o que adicionar ou mudar',
    'editavatar.generatefirst': 'Gere um avatar primeiro, depois você pode editá-lo aqui',
    'editavatar.unlockprompt': 'Gere seu primeiro avatar para desbloquear a edição',
    'edit.title': 'EDITAR AVATAR',
    'edit.unlocked': 'DESBLOQUEADO',
    'edit.editing': 'EDITANDO ESTE AVATAR',
    'edit.description': 'Modificações aplicadas a este avatar específico. Escolha seu badge após editar.',
    'edit.placeholder': 'ex: "adicionar brincos", "mudar camiseta para jaqueta de couro", "adicionar cicatriz no rosto"',
    'edit.note': 'Apenas mudanças de rosto, cabelo, expressão, roupa e acessórios são permitidas. Escolha seu badge após editar.',
    
    // Your Identities
    'youridentities.title': 'SUAS IDENTIDADES',
    'youridentities.description': 'Clique em qualquer avatar para carregá-lo e aplicar logos ou fazer edições sem gerar um novo',
    'identities.title': 'SUAS IDENTIDADES',
    'identities.empty': 'Nenhum avatar gerado ainda',
    
    // Choose Badge
    'choosebadge.title': 'ESCOLHA SEU BADGE',
    
    // Generating messages
    'generating.wait': 'A geração por IA pode levar 10-20 segundos',
    'generating.configure': 'Configure sua identidade e clique em Gerar',
    'generating.unique': 'Cada avatar é único e gerado por IA',
    
    // Errors (keys sent by the server for limits and image-provider failures)
    'error.limit.burst': "Muitas gerações em pouco tempo. Aguarde um minuto e tente novamente.",
    'error.limit.daily_ip': "Você atingiu o limite de gerações de hoje. Volte amanhã.",
    'error.limit.daily_global': "O serviço atingiu o limite de gerações de hoje. Volte amanhã.",
    'error.limit.composite': "Muitas trocas de logo em pouco tempo. Aguarde um momento e tente novamente.",
    'error.provider.quota': "O serviço atingiu o limite de gerações de hoje. Volte amanhã.",
    'error.provider.unavailable': "O gerador de imagens está instável agora. Tente novamente em instantes.",
    'error.provider.rejected': "O filtro de conteúdo do gerador recusou o pedido. Mude a descrição e tente novamente.",
  },
  es: {
    // Header
    'header.title': 'GENERADOR DE PFP ZCASH',
    'header.subtitle': 'Identidad de la Comunidad',
    'tab.generator': 'GENERADOR',
    'tab.ledger': 'REGISTRO',
    
    // Archetype Section
    'archetype.title': 'ARQUETIPO',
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
    'physiognomy.title': 'FISIONOMÍA',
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
    'physiognomy.hairstyle.longstraight': 'Largo Liso',
    'physiognomy.hairstyle.wavy': 'Ondulado',
    'physiognomy.hairstyle.curly': 'Rizado',
    'physiognomy.hairstyle.pixie': 'Pixie',
    'physiognomy.hairstyle.braids': 'Trenzas',
    'physiognomy.hairstyle.ponytail': 'Cola de Caballo',
    'physiognomy.hairstyle.bangs': 'Con Flequillo',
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
    'physiognomy.makeup': 'MAQUILLAJE',
    'physiognomy.makeup.natural': 'Natural',
    'physiognomy.makeup.subtle': 'Sutil',
    'physiognomy.makeup.bold': 'Marcado',
    'physiognomy.makeup.cyber': 'Cyber',
    'physiognomy.makeup.smoky': 'Ojos Ahumados',
    'physiognomy.accessory': 'ACCESORIO',
    'physiognomy.accessory.none': 'Ninguno',
    'physiognomy.accessory.earrings': 'Aretes de Aro',
    'physiognomy.accessory.studs': 'Aretes Pequeños',
    'physiognomy.accessory.choker': 'Gargantilla',
    'physiognomy.accessory.piercings': 'Piercing Nasal',
    
    // Face Direction
    'facedirection.title': 'DIRECCIÓN DEL ROSTRO',
    'facedirection.left': 'Izquierda',
    'facedirection.center': 'Centro',
    'facedirection.right': 'Derecha',
    
    // T-Shirt Color
    'tshirtcolor.title': 'COLOR DE CAMISETA',
    'tshirt.title': 'COLOR DE CAMISETA',
    'tshirt.black': 'NEGRO',
    'tshirt.white': 'BLANCO',
    'tshirt.gray': 'GRIS',
    'tshirt.navy': 'MARINO',
    'tshirt.zcash': 'ZCASH',
    'tshirt.green': 'VERDE',
    
    // Terminal Alias
    'terminalalias.title': 'ALIAS DE TERMINAL',
    'terminal.title': 'ALIAS DE TERMINAL',
    'terminal.placeholder': 'usuario',
    'terminal.yours': 'TUYOS',
    'terminal.global': 'GLOBAL',
    
    // Buttons
    'buttons.generate': 'GENERAR NUEVA IDENTIDAD',
    'buttons.edit': 'EDITAR AVATAR',
    'buttons.undo': 'DESHACER',
    'buttons.download': 'DESCARGAR PNG',
    'button.generate': 'GENERAR NUEVA IDENTIDAD',
    'button.edit': 'EDITAR AVATAR',
    'button.undo': 'DESHACER',
    'button.delete': 'Eliminar',
    'button.deleteselected': 'Eliminar Seleccionados',
    
    // Edit Section
    'editavatar.title': 'EDITAR AVATAR',
    'editavatar.unlocked': 'DESBLOQUEADO',
    'editavatar.locked': '{count} MÁS PARA DESBLOQUEAR',
    'editavatar.editing': 'Editando este avatar',
    'editavatar.description': 'Modificaciones aplicadas a este avatar específico. Elige tu insignia después de editar.',
    'editavatar.inputlabel': 'Describe qué agregar o cambiar',
    'editavatar.generatefirst': 'Genera un avatar primero, luego podrás editarlo aquí',
    'editavatar.unlockprompt': 'Genera tu primer avatar para desbloquear la edición',
    'edit.title': 'EDITAR AVATAR',
    'edit.unlocked': 'DESBLOQUEADO',
    'edit.editing': 'EDITANDO ESTE AVATAR',
    'edit.description': 'Modificaciones aplicadas a este avatar específico. Elige tu insignia después de editar.',
    'edit.placeholder': 'ej: "agregar aretes", "cambiar camiseta por chaqueta de cuero", "agregar cicatriz en la mejilla"',
    'edit.note': 'Solo se permiten cambios de rostro, cabello, expresión, ropa y accesorios. Elige tu insignia después de editar.',
    
    // Your Identities
    'youridentities.title': 'TUS IDENTIDADES',
    'youridentities.description': 'Haz clic en cualquier avatar para cargarlo y aplicar logos o hacer ediciones sin generar uno nuevo',
    'identities.title': 'TUS IDENTIDADES',
    'identities.empty': 'No se han generado avatares aún',
    
    // Choose Badge
    'choosebadge.title': 'ELIGE TU INSIGNIA',
    
    // Generating messages
    'generating.wait': 'La generación por IA puede tomar 10-20 segundos',
    'generating.configure': 'Configura tu identidad y presiona Generar',
    'generating.unique': 'Cada avatar es único y generado por IA',
    
    // Errors (keys sent by the server for limits and image-provider failures)
    'error.limit.burst': "Demasiadas generaciones en poco tiempo. Espera un minuto e inténtalo de nuevo.",
    'error.limit.daily_ip': "Alcanzaste el límite de generaciones de hoy. Vuelve mañana.",
    'error.limit.daily_global': "El servicio alcanzó el límite de generaciones de hoy. Vuelve mañana.",
    'error.limit.composite': "Demasiados cambios de logo en poco tiempo. Espera un momento e inténtalo de nuevo.",
    'error.provider.quota': "El servicio alcanzó el límite de generaciones de hoy. Vuelve mañana.",
    'error.provider.unavailable': "El generador de imágenes está inestable ahora. Inténtalo de nuevo en unos instantes.",
    'error.provider.rejected': "El filtro de contenido del generador rechazó la solicitud. Cambia la descripción e inténtalo de nuevo.",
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

  const t = (key: string, params?: Record<string, any>): string => {
    let translation = translations[language][key as keyof typeof translations['en']] || key;
    
    // Replace parameters in the translation string
    if (params) {
      Object.keys(params).forEach(param => {
        translation = translation.replace(`{${param}}`, String(params[param]));
      });
    }
    
    return translation;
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