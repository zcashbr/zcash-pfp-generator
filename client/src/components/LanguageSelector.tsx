import { Globe } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Sem bandeiras: o Windows não desenha emoji de bandeira (aparecia "us" no
// botão) e idioma não é país (português não é só do Brasil).
const languages = [
  { code: 'en', name: 'English' },
  { code: 'pt', name: 'Português' },
  { code: 'es', name: 'Español' },
];

export function LanguageSelector() {
  const { language, setLanguage } = useLanguage();
  const current = languages.find((l) => l.code === language) ?? languages[0];

  return (
    <Select value={language} onValueChange={(value) => setLanguage(value as 'en' | 'pt' | 'es')}>
      {/* No celular o botão mostra só a sigla (EN, PT, ES); a partir de 640px, o nome. */}
      <SelectTrigger
        aria-label={current.name}
        className="w-auto sm:w-[140px] shrink-0 bg-[#1a1a1a] border-gray-700 text-white hover:border-yellow-400 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-yellow-400" />
          <SelectValue>
            <span className="sm:hidden">{current.code.toUpperCase()}</span>
            <span className="hidden sm:inline">{current.name}</span>
          </SelectValue>
        </div>
      </SelectTrigger>
      <SelectContent className="bg-[#1a1a1a] border-gray-700">
        {languages.map((lang) => (
          <SelectItem
            key={lang.code}
            value={lang.code}
            className="text-white hover:bg-yellow-400 hover:text-black focus:bg-yellow-400 focus:text-black cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="w-6 text-xs font-bold text-gray-400">{lang.code.toUpperCase()}</span>
              <span>{lang.name}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}