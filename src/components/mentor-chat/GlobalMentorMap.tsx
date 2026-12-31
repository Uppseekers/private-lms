import React, { useEffect, useMemo, useState } from 'react';
import { Globe, ShieldCheck, Clock, Radio, Sparkles, Wifi } from 'lucide-react';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { cn } from '@/lib/utils';

export type ContinentId =
  | 'north_america'
  | 'south_america'
  | 'europe'
  | 'africa'
  | 'asia'
  | 'oceania';

export interface CountryHub {
  name: string;
  shortCode: string;
  isoNumeric: string;
  flag: string;
  city: string;
  timezone: string;
  continent: ContinentId;
  lon: number;
  lat: number;
}

export const COUNTRY_HUBS: CountryHub[] = [
  {
    name: 'United States (US)',
    shortCode: 'US',
    isoNumeric: '840',
    flag: '🇺🇸',
    city: 'New York / Boston',
    timezone: 'America/New_York',
    continent: 'north_america',
    lon: -74.0,
    lat: 40.7,
  },
  {
    name: 'Canada (CA)',
    shortCode: 'CA',
    isoNumeric: '124',
    flag: '🇨🇦',
    city: 'Toronto',
    timezone: 'America/Toronto',
    continent: 'north_america',
    lon: -79.4,
    lat: 43.7,
  },
  {
    name: 'United Kingdom (UK)',
    shortCode: 'UK',
    isoNumeric: '826',
    flag: '🇬🇧',
    city: 'London',
    timezone: 'Europe/London',
    continent: 'europe',
    lon: -0.1,
    lat: 51.5,
  },
  {
    name: 'Germany (DE)',
    shortCode: 'DE',
    isoNumeric: '276',
    flag: '🇩🇪',
    city: 'Berlin / Munich',
    timezone: 'Europe/Berlin',
    continent: 'europe',
    lon: 13.4,
    lat: 52.5,
  },
  {
    name: 'Singapore (SG)',
    shortCode: 'SG',
    isoNumeric: '702',
    flag: '🇸🇬',
    city: 'Singapore',
    timezone: 'Asia/Singapore',
    continent: 'asia',
    lon: 103.8,
    lat: 1.35,
  },
  {
    name: 'Australia (AU)',
    shortCode: 'AU',
    isoNumeric: '036',
    flag: '🇦🇺',
    city: 'Sydney / Melbourne',
    timezone: 'Australia/Sydney',
    continent: 'oceania',
    lon: 151.2,
    lat: -33.8,
  },
];

// Origin hub (New Delhi, India)
const ORIGIN_HUB = {
  city: 'India',
  lon: 77.2,
  lat: 28.6,
};

const MAP_WIDTH = 800;
const MAP_HEIGHT = 400;

function projectPoint(lon: number, lat: number): [number, number] {
  const clampedLat = Math.max(-60, Math.min(84, lat));
  const x = ((lon + 180) / 360) * MAP_WIDTH;
  const y = ((84 - clampedLat) / 144) * MAP_HEIGHT;
  return [x, y];
}

function ringToPath(ring: number[][]): string {
  if (!ring || ring.length < 2) return '';
  let d = '';
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    if (lat < -60) continue;
    const [x, y] = projectPoint(lon, lat);
    if (i === 0 || !d) {
      d += `M${x.toFixed(1)},${y.toFixed(1)}`;
    } else {
      const prevLon = ring[i - 1][0];
      // Split across antimeridian to prevent horizontal streak artifacts
      if (Math.abs(lon - prevLon) > 180) {
        d += `M${x.toFixed(1)},${y.toFixed(1)}`;
      } else {
        d += `L${x.toFixed(1)},${y.toFixed(1)}`;
      }
    }
  }
  return d ? `${d}Z` : '';
}

function geometryToPath(geometry: any): string {
  if (!geometry) return '';
  if (geometry.type === 'Polygon') {
    return (geometry.coordinates || []).map(ringToPath).join(' ');
  }
  if (geometry.type === 'MultiPolygon') {
    return (geometry.coordinates || [])
      .map((poly: number[][][]) => poly.map(ringToPath).join(' '))
      .join(' ');
  }
  return '';
}

function inferContinent(lon: number, lat: number): ContinentId {
  if (lon < -30) return lat >= 12 ? 'north_america' : 'south_america';
  if (lon >= -30 && lon <= 50 && lat >= 35) return 'europe';
  if (lon >= -25 && lon <= 55 && lat < 35) return 'africa';
  if (lon >= 110 && lat < -10) return 'oceania';
  return 'asia';
}

function getFeatureCenter(geometry: any): [number, number] {
  const ring =
    geometry?.type === 'Polygon'
      ? geometry.coordinates?.[0]
      : geometry?.type === 'MultiPolygon'
      ? geometry.coordinates?.[0]?.[0]
      : null;
  if (!Array.isArray(ring) || ring.length === 0) return [0, 0];
  let sumLon = 0;
  let sumLat = 0;
  for (const pt of ring) {
    sumLon += pt[0];
    sumLat += pt[1];
  }
  return [sumLon / ring.length, sumLat / ring.length];
}

interface GlobalMentorMapProps {
  selectedCountry: string;
  onSelectCountry?: (countryName: string) => void;
  connectionState: 'idle' | 'connecting' | 'connected';
  mentorName?: string;
  chatStartedAt?: string;
}

function formatCountryLocalTime(timezone: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    return '--:--';
  }
}

function formatChatStartTime(iso?: string): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Just now';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function GlobalMentorMap({
  selectedCountry,
  onSelectCountry,
  connectionState,
  mentorName,
  chatStartedAt,
}: GlobalMentorMapProps) {
  const [now, setNow] = useState(() => new Date());
  const [connectingStep, setConnectingStep] = useState(0);

  const countryFeatures = useMemo(() => {
    const fc: any = feature(worldAtlas as any, (worldAtlas as any).objects.countries);
    return (fc?.features || [])
      .filter((f: any) => String(f.id) !== '010') // Exclude Antarctica
      .map((f: any) => {
        const [cLon, cLat] = getFeatureCenter(f.geometry);
        return {
          id: String(f.id || ''),
          name: f.properties?.name || '',
          path: geometryToPath(f.geometry),
          continent: inferContinent(cLon, cLat),
        };
      })
      .filter((f: any) => f.path);
  }, []);

  const activeHub = useMemo(() => {
    const q = (selectedCountry || '').trim().toLowerCase();
    if (!q) return COUNTRY_HUBS[0];
    return (
      COUNTRY_HUBS.find((h) => h.name.toLowerCase() === q) ||
      COUNTRY_HUBS.find((h) => q.includes(h.name.split(' (')[0].toLowerCase())) ||
      COUNTRY_HUBS.find((h) => new RegExp(`\\b${h.shortCode.toLowerCase()}\\b`).test(q)) ||
      COUNTRY_HUBS[0]
    );
  }, [selectedCountry]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (connectionState !== 'connecting') {
      setConnectingStep(0);
      return;
    }
    const ticker = setInterval(() => {
      setConnectingStep((prev) => (prev + 1) % 3);
    }, 2200);
    return () => clearInterval(ticker);
  }, [connectionState]);

  const connectingMessages = [
    `Scanning verified mentors in ${activeHub.name.split(' (')[0]}...`,
    `Syncing ${activeHub.city} timezone (${formatCountryLocalTime(activeHub.timezone, now)})...`,
    `Encrypted channel ready — awaiting mentor pickup...`,
  ];

  // 15-minute free countdown calculation
  let freeRemainingLabel = '15:00';
  let isFreeActive = true;
  if (connectionState === 'connected' && chatStartedAt) {
    const startMs = new Date(chatStartedAt).getTime();
    if (!Number.isNaN(startMs)) {
      const elapsedSec = Math.max(0, Math.floor((now.getTime() - startMs) / 1000));
      const freeWindowSec = 15 * 60;
      if (elapsedSec < freeWindowSec) {
        const rem = freeWindowSec - elapsedSec;
        const mins = Math.floor(rem / 60);
        const secs = rem % 60;
        freeRemainingLabel = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      } else {
        isFreeActive = false;
        freeRemainingLabel = 'Standard Session';
      }
    }
  }

  const [origX, origY] = projectPoint(ORIGIN_HUB.lon, ORIGIN_HUB.lat);
  const [destX, destY] = projectPoint(activeHub.lon, activeHub.lat);
  const midX = (origX + destX) / 2;
  const dist = Math.hypot(destX - origX, destY - origY);
  const midY = Math.min(origY, destY) - Math.max(36, dist * 0.24);
  const arcPath = `M ${origX.toFixed(1)} ${origY.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${destX.toFixed(1)} ${destY.toFixed(1)}`;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#0B1120] border border-slate-800 shadow-2xl text-white flex flex-col justify-between min-h-[260px] sm:min-h-[380px] lg:min-h-[540px]">
      {/* Top Proton-style HUD */}
      <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0B1120]/85 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              'w-9 h-9 rounded-xl flex items-center justify-center border',
              connectionState === 'connected'
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : connectionState === 'connecting'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-300 animate-pulse'
                : 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300'
            )}
          >
            {connectionState === 'connected' ? (
              <ShieldCheck className="w-5 h-5" />
            ) : connectionState === 'connecting' ? (
              <Radio className="w-5 h-5" />
            ) : (
              <Globe className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-100">
                {connectionState === 'connected'
                  ? `Connected • ${activeHub.name.split(' (')[0]}`
                  : connectionState === 'connecting'
                  ? `Routing to ${activeHub.name.split(' (')[0]}...`
                  : 'Global Mentor Network'}
              </span>
              {connectionState === 'connected' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  LIVE
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              {connectionState === 'connected'
                ? `${mentorName || 'Verified Mentor'} • ${activeHub.city}`
                : connectionState === 'connecting'
                ? connectingMessages[connectingStep]
                : 'Select a destination country on the map to connect directly'}
            </p>
            <p className="text-[11px] text-slate-400 sm:hidden">
              {connectionState === 'connected'
                ? `${mentorName || 'Mentor'} • ${activeHub.shortCode}`
                : connectionState === 'connecting'
                ? 'Matching mentor...'
                : 'Tap a country pin'}
            </p>
          </div>
        </div>

        {/* Country Local Time Pill */}
        <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 rounded-xl px-3 py-1.5">
          <Clock className="w-3.5 h-3.5 text-sky-400" />
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 leading-none">
              {activeHub.shortCode} Local Time
            </div>
            <div className="text-xs font-mono font-bold text-slate-100 mt-0.5">
              {formatCountryLocalTime(activeHub.timezone, now)}
            </div>
          </div>
        </div>
      </div>

      {/* Real Natural Earth SVG World Map */}
      <div className="relative flex-1 flex items-center justify-center p-2 sm:p-4 select-none">
        {connectionState === 'connected' && (
          <div
            className="absolute inset-0 pointer-events-none opacity-35 transition-opacity duration-700"
            style={{
              background: `radial-gradient(circle at ${(destX / MAP_WIDTH) * 100}% ${(destY / MAP_HEIGHT) * 100}%, rgba(16, 185, 129, 0.5), rgba(56, 189, 248, 0.2) 35%, transparent 65%)`,
            }}
          />
        )}

        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="w-full h-auto max-h-[200px] sm:max-h-[320px] lg:max-h-[360px] drop-shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Interactive Global Mentor World Map"
        >
          <defs>
            <pattern id="mapDotGrid" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="0.7" fill="#1e293b" />
            </pattern>
            <linearGradient id="connectedCountryGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#10b981" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#059669" stopOpacity="1" />
            </linearGradient>
            <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#818cf8" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
            <filter id="glowFilter" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#mapDotGrid)" rx="12" />

          {/* Real Country Polygons */}
          <g>
            {countryFeatures.map((cf: any, idx: number) => {
              const isTargetCountry = cf.id === activeHub.isoNumeric;
              const isTargetContinent = cf.continent === activeHub.continent;
              const matchedHub = COUNTRY_HUBS.find((h) => h.isoNumeric === cf.id);

              let fill = '#162238';
              let stroke = '#243554';
              let strokeWidth = 0.55;

              if (connectionState === 'connected') {
                if (isTargetCountry) {
                  fill = 'url(#connectedCountryGrad)';
                  stroke = '#6ee7b7';
                  strokeWidth = 1.2;
                } else if (isTargetContinent) {
                  fill = '#12404a';
                  stroke = '#2dd4bf';
                  strokeWidth = 0.7;
                }
              } else if (connectionState === 'connecting') {
                if (isTargetCountry) {
                  fill = '#1d4ed8';
                  stroke = '#38bdf8';
                  strokeWidth = 1.1;
                } else if (isTargetContinent) {
                  fill = '#1b3155';
                  stroke = '#38bdf8';
                  strokeWidth = 0.65;
                }
              } else if (isTargetCountry) {
                fill = '#2b3b6e';
                stroke = '#818cf8';
                strokeWidth = 1;
              } else if (isTargetContinent) {
                fill = '#1b2b4a';
                stroke = '#334b77';
              }

              return (
                <path
                  key={`${cf.id}-${idx}`}
                  d={cf.path}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  onClick={() => {
                    if (matchedHub && onSelectCountry) {
                      onSelectCountry(matchedHub.name);
                    }
                  }}
                  className={cn(
                    'transition-colors duration-500',
                    matchedHub && onSelectCountry ? 'cursor-pointer hover:brightness-125' : ''
                  )}
                />
              );
            })}
          </g>

          {/* Animated Connection Arc */}
          {connectionState !== 'idle' && (
            <path
              d={arcPath}
              fill="none"
              stroke="url(#arcGrad)"
              strokeWidth={connectionState === 'connected' ? 2.8 : 2.2}
              strokeDasharray={connectionState === 'connecting' ? '6 5' : 'none'}
              filter="url(#glowFilter)"
            >
              {connectionState === 'connecting' && (
                <animate
                  attributeName="stroke-dashoffset"
                  from="22"
                  to="0"
                  dur="0.85s"
                  repeatCount="indefinite"
                />
              )}
            </path>
          )}

          {/* Origin Pin */}
          <g transform={`translate(${origX}, ${origY})`}>
            <circle r="4" fill="#818cf8" stroke="#0B1120" strokeWidth="1.5" />
            <text y="14" textAnchor="middle" className="fill-slate-300 text-[9px] font-bold">
              You
            </text>
          </g>

          {/* Country Hub Pins */}
          {COUNTRY_HUBS.map((hub) => {
            const [hx, hy] = projectPoint(hub.lon, hub.lat);
            const isSelected = hub.name === activeHub.name;
            const isConnected = isSelected && connectionState === 'connected';
            const isConnecting = isSelected && connectionState === 'connecting';

            return (
              <g
                key={hub.shortCode}
                transform={`translate(${hx}, ${hy})`}
                onClick={() => onSelectCountry?.(hub.name)}
                className={onSelectCountry ? 'cursor-pointer' : ''}
              >
                {(isConnected || isConnecting) && (
                  <circle
                    r="14"
                    fill="none"
                    stroke={isConnected ? '#34d399' : '#38bdf8'}
                    strokeWidth="1.5"
                    opacity="0.7"
                  >
                    <animate attributeName="r" from="5" to="20" dur="1.7s" repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.85" to="0" dur="1.7s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle
                  r={isSelected ? 6 : 4.5}
                  fill={
                    isConnected
                      ? '#34d399'
                      : isConnecting
                      ? '#38bdf8'
                      : isSelected
                      ? '#818cf8'
                      : '#64748b'
                  }
                  stroke="#0B1120"
                  strokeWidth="1.8"
                  filter={isSelected ? 'url(#glowFilter)' : undefined}
                />
                <text
                  y="-10"
                  textAnchor="middle"
                  className={cn(
                    'text-[9.5px] font-extrabold',
                    isConnected
                      ? 'fill-emerald-300'
                      : isSelected
                      ? 'fill-white'
                      : 'fill-slate-300'
                  )}
                >
                  {hub.shortCode}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom Connection Telemetry Bar */}
      <div className="relative z-10 px-4 py-3 sm:px-5 bg-slate-900/90 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <Wifi
              className={cn(
                'w-3.5 h-3.5',
                connectionState === 'connected'
                  ? 'text-emerald-400'
                  : connectionState === 'connecting'
                  ? 'text-sky-400'
                  : 'text-slate-400'
              )}
            />
            <span className="text-slate-300 font-semibold">
              {activeHub.flag} {activeHub.city}
            </span>
          </div>
          {connectionState === 'connected' && chatStartedAt && (
            <div className="text-slate-400">
              Chat started:{' '}
              <span className="text-slate-100 font-semibold">{formatChatStartTime(chatStartedAt)}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {connectionState === 'connected' ? (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] border',
                isFreeActive
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                  : 'bg-indigo-500/15 text-indigo-300 border-indigo-400/40'
              )}
            >
              <Sparkles className="w-3 h-3" />
              {isFreeActive ? `FREE 15m Timer: ${freeRemainingLabel}` : freeRemainingLabel}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              <Sparkles className="w-3 h-3" /> First 15 Mins Free
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
