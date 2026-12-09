import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import type { LatLng } from '../domain/geo';

const NLSC_EMAP = 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}';
const TAIWAN: LatLng = { lat: 23.75, lng: 120.95 };

const pin = L.divIcon({
  className: '',
  html: '<div class="pin visited" style="width:28px;height:28px"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function ClickToSet({ onChange }: { onChange: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ at }: { at: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (at) map.setView([at.lat, at.lng], Math.max(map.getZoom(), 15));
  }, [at?.lat, at?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** 在地圖上點一下決定營地位置；圖釘也可以拖曳微調 */
export function LocationPicker({ value, onChange }: { value: LatLng | null; onChange: (p: LatLng) => void }) {
  const start = value ?? TAIWAN;
  return (
    <div style={{ height: 240, borderRadius: 16, overflow: 'hidden' }}>
      <MapContainer center={[start.lat, start.lng]} zoom={value ? 15 : 7} style={{ height: '100%' }}>
        <TileLayer url={NLSC_EMAP} attribution="© 內政部國土測繪中心" maxZoom={19} />
        <ClickToSet onChange={onChange} />
        <FlyTo at={value} />
        {value && (
          <Marker
            position={[value.lat, value.lng]}
            icon={pin}
            draggable
            eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onChange({ lat: p.lat, lng: p.lng }); } }}
          />
        )}
      </MapContainer>
    </div>
  );
}
