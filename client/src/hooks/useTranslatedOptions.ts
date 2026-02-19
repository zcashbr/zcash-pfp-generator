import { useLanguage } from "@/contexts/LanguageContext";

export function useTranslatedOptions() {
  const { t } = useLanguage();

  const AVATAR_STYLES = [
    { id: "cyberpunk" as const, label: t('archetype.cypherpunk'), desc: t('archetype.cypherpunk.desc') },
    { id: "dev" as const, label: t('archetype.coredev'), desc: t('archetype.coredev.desc') },
    { id: "activist" as const, label: t('archetype.activist'), desc: t('archetype.activist.desc') },
    { id: "node" as const, label: t('archetype.nodeoperator'), desc: t('archetype.nodeoperator.desc') },
    { id: "maxi" as const, label: t('archetype.zcashmaxi'), desc: t('archetype.zcashmaxi.desc') },
    { id: "zebra" as const, label: t('archetype.zebra'), desc: t('archetype.zebra.desc') },
    { id: "zepe" as const, label: t('archetype.zepe'), desc: t('archetype.zepe.desc') },
  ];

  const MALE_HAIR_OPTIONS = [
    { value: "short", label: t('physiognomy.hairstyle.shortcrop') },
    { value: "undercut", label: t('physiognomy.hairstyle.undercut') },
    { value: "long", label: t('physiognomy.hairstyle.longhair') },
    { value: "bald", label: t('physiognomy.hairstyle.bald') },
    { value: "dreadlocks", label: t('physiognomy.hairstyle.dreadlocks') },
    { value: "mohawk", label: t('physiognomy.hairstyle.mohawk') },
    { value: "bob", label: t('physiognomy.hairstyle.bob') },
  ];

  const FEMALE_HAIR_OPTIONS = [
    { value: "long", label: t('physiognomy.hairstyle.longstraight') },
    { value: "wavy", label: t('physiognomy.hairstyle.wavy') },
    { value: "curly", label: t('physiognomy.hairstyle.curly') },
    { value: "bob", label: t('physiognomy.hairstyle.bob') },
    { value: "pixie", label: t('physiognomy.hairstyle.pixie') },
    { value: "braids", label: t('physiognomy.hairstyle.braids') },
    { value: "ponytail", label: t('physiognomy.hairstyle.ponytail') },
    { value: "bangs", label: t('physiognomy.hairstyle.bangs') },
    { value: "dreadlocks", label: t('physiognomy.hairstyle.dreadlocks') },
    { value: "short", label: t('physiognomy.hairstyle.shortcrop') },
  ];

  const FACIAL_HAIR_OPTIONS = [
    { value: "none", label: t('physiognomy.facialhair.clean') },
    { value: "stubble", label: t('physiognomy.facialhair.stubble') },
    { value: "beard", label: t('physiognomy.facialhair.beard') },
    { value: "mustache", label: t('physiognomy.facialhair.mustache') },
  ];

  const SKIN_TONE_OPTIONS = [
    { value: "light", label: t('physiognomy.skintone.light') },
    { value: "medium", label: t('physiognomy.skintone.medium') },
    { value: "dark", label: t('physiognomy.skintone.dark') },
    { value: "pale", label: t('physiognomy.skintone.pale') },
  ];

  return {
    AVATAR_STYLES,
    MALE_HAIR_OPTIONS,
    FEMALE_HAIR_OPTIONS,
    FACIAL_HAIR_OPTIONS,
    SKIN_TONE_OPTIONS,
  };
}
