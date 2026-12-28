import React, { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';

interface LocationMapProps {
  address: string;
  latitude: number;
  longitude: number;
  mapsUrl: string;
  phone: string;
  quotaExceeded: boolean;
}

const MarkerWithCard: React.FC<{
  position: { lat: number; lng: number };
  address: string;
  phone: string;
  mapsUrl: string;
}> = ({ position, address, phone, mapsUrl }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(true);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setOpen((v) => !v)}
        title="Crown Shy — 70 Pine Street"
      >
        <Pin background="#C9A25D" borderColor="#0D0D0F" glyphColor="#0D0D0F" scale={1.15} />
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={() => setOpen(false)}>
          <div className="text-[#0D0D0F] p-1">
            <p className="font-semibold text-sm">Crown Shy</p>
            <p className="text-xs text-neutral-700 mt-0.5">{address}</p>
            <p className="text-xs text-neutral-700 mt-0.5">{phone}</p>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-2 text-xs font-semibold text-amber-800 underline focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-900"
            >
              Open in Google Maps
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const LocationMap: React.FC<LocationMapProps> = ({
  address,
  latitude,
  longitude,
  mapsUrl,
  phone,
  quotaExceeded,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const center = { lat: latitude || 40.7064, lng: longitude || -74.0076 };

  if (!apiKey || quotaExceeded) {
    return (
      <div className="w-full h-[380px] rounded-xl border border-[#C9A25D]/25 bg-[#151519] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#C9A25D] mb-3" />
        <p className="font-display text-2xl text-[#F4EFE6]">70 Pine Street, New York</p>
        <p className="text-sm text-[#B3ACA0] mt-1 max-w-md">
          {address} · Financial District, Lower Manhattan ({center.lat.toFixed(4)}, {center.lng.toFixed(4)})
        </p>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] transition-colors"
        >
          <span>Get Directions on Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="w-full h-[380px] md:h-[440px] rounded-xl overflow-hidden border border-[#C9A25D]/25 bg-[#151519]" data-testid="google-map-container">
      <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="US">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={center}
          defaultZoom={16}
          gestureHandling="cooperative"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <MarkerWithCard position={center} address={address} phone={phone} mapsUrl={mapsUrl} />
        </GoogleMap>
      </APIProvider>
    </div>
  );
};
