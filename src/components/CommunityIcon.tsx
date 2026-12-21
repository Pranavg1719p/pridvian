import { Bot, Code2, Gamepad2, Lightbulb, Microscope, Palette } from 'lucide-react';

interface CommunityIconProps {
  iconKey: string;
  size?: 'sm' | 'md';
}

export function CommunityIcon({ iconKey, size = 'md' }: CommunityIconProps) {
  const dim = size === 'sm' ? 'w-9 h-9 rounded-lg' : 'w-11 h-11 rounded-xl';
  const iconDim = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  switch (iconKey) {
    case 'bot':
      return (
        <div
          className={`${dim} flex items-center justify-center bg-gradient-to-br from-[#B46914] to-[#6E3B0A] border border-[#F59E08]/40 text-[#FEF3C7] shadow-md shadow-black/30`}
        >
          <Bot className={iconDim} />
        </div>
      );
    case 'code':
      return (
        <div
          className={`${dim} flex items-center justify-center bg-gradient-to-br from-[#F59E08] to-[#B45309] border border-[#FBBF24]/45 text-[#FFFBEB] shadow-md shadow-black/30`}
        >
          <Code2 className={iconDim} />
        </div>
      );
    case 'lightbulb':
      return (
        <div
          className={`${dim} flex items-center justify-center bg-gradient-to-br from-[#F59E08] to-[#D97706] border border-[#FCD34D]/45 text-[#FFFBEB] shadow-md shadow-black/30`}
        >
          <Lightbulb className={iconDim} />
        </div>
      );
    case 'palette':
      return (
        <div
          className={`${dim} flex items-center justify-center bg-gradient-to-br from-[#EA580C] to-[#9A3412] border border-[#FB923C]/40 text-[#FFEDD5] shadow-md shadow-black/30`}
        >
          <Palette className={iconDim} />
        </div>
      );
    case 'gamepad':
      return (
        <div
          className={`${dim} flex items-center justify-center bg-gradient-to-br from-[#F97316] to-[#C2410C] border border-[#FB923C]/40 text-[#FFF7ED] shadow-md shadow-black/30`}
        >
          <Gamepad2 className={iconDim} />
        </div>
      );
    default:
      return (
        <div
          className={`${dim} flex items-center justify-center bg-gradient-to-br from-[#C2781A] to-[#783F0C] border border-[#F59E08]/35 text-[#FEF3C7] shadow-md shadow-black/30`}
        >
          <Microscope className={iconDim} />
        </div>
      );
  }
}
