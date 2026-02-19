import { Globe } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const languages = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'pt', name: 'Português', flag: '🇧🇷' },
  { code: 'es', name: 'Español', flag: '🇪🇸' },
];

export function LanguageSelector() {
  const { language, setLanguage } = useLanguage();

  return (
    <Select value={language} onValueChange={(value) => setLanguage(value as 'en' | 'pt' | 'es')}>
      <SelectTrigger className="w-[140px] bg-[#1a1a1a] border-gray-700 text-white hover:border-yellow-400 transition-colors">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-yellow-400" />
          <SelectValue />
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
              <span>{lang.flag}</span>
              <span>{lang.name}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
