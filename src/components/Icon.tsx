const PATHS: Record<string, string[]> = {
  map: ['M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z', 'M9 4v14M15 6v14'],
  book: ['M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z', 'M9 9h6M9 13h4'],
  plus: ['M12 5v14M5 12h14'],
  badge: ['M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12z', 'm8.5 14-1.5 7 5-3 5 3-1.5-7'],
  tent: ['M3 20 12 4l9 16z', 'M9 20l3-5 3 5'],
  gear: ['M3 20 12 4l9 16z', 'M12 4v16'],
  back: ['m15 18-6-6 6-6'],
  close: ['M6 6l12 12M18 6 6 18'],
  pin: ['M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z', 'M12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'],
  photo: ['M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M9 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'm21 16-5-5-8 8'],
  check: ['M20 6 9 17l-5-5'],
  snow: ['M12 2v20M4.9 6.5l14.2 11M19.1 6.5 4.9 17.5'],
  rain: ['M20 15a4 4 0 0 0-2-7.5 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 16h13', 'M8 19v2M12 19v2M16 19v2'],
  mountain: ['m3 20 6-10 4 6 3-4 5 8z'],
  repeat: ['M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5'],
  calendar: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M3 10h18M8 3v4M16 3v4'],
  flag: ['M5 21V4M5 4h11l-2 4 2 4H5'],
};

export function Icon({ name, size = 22, color = 'currentColor', stroke = 2 }: { name: keyof typeof PATHS | string; size?: number; color?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {(PATHS[name] ?? []).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
