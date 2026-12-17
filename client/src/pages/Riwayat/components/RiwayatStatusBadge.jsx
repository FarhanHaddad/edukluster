import Badge from '../../../components/ui/Badge';

const tones = {
  Konvergen: 'success',
  'Tidak Konvergen': 'warning',
  Selesai: 'success',
  '4 tahap selesai': 'success',
  'Profil siap': 'success',
  Proses: 'warning',
};

export default function RiwayatStatusBadge({ label }) {
  return <Badge tone={tones[label] ?? 'neutral'}>{label ?? '--'}</Badge>;
}
