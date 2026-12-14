import { useNavigate } from 'react-router-dom';
import { useLiveList } from '../../hooks/useLiveList';
import { BedDouble } from 'lucide-react';
import { ipdApi } from '../../api/endpoints';
import { useList } from '../../hooks/useResource';
import { useFilters } from '../../hooks/useFilters';
import { useAuth } from '../../context/AuthContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import ResourceList from '../../components/data/ResourceList';
import SearchBar from '../../components/data/SearchBar';
import { DateFilter, FilterBar, FilterSelect, LIST_DATE_PRESETS } from '../../components/data/Filters';
import { EmptyState } from '../../components/ui/States';
import Button from '../../components/ui/Button';
import { statusOptions } from '../../utils/status';
import { useRoomTypeOptions } from '../../hooks/useLookups';
import { ipdColumns } from './ipdColumns';

const DEFAULTS = { search: '', status: 'ADMITTED', roomTypeId: '', from: '', to: '' };

export default function IpdList() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const { data: settings } = useClinicSettings();
  const [filters, setFilters] = useFilters(DEFAULTS);
  const query = useList(ipdApi, filters, useLiveList());
  const roomTypes = useRoomTypeOptions();

  const toolbar = (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <SearchBar value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Search patient, mobile or IPD no." className="md:max-w-sm lg:w-64" />
      <FilterBar>
        <FilterSelect label="Status" value={filters.status} onChange={(status) => setFilters({ status })} options={statusOptions('ipd')} />
        <FilterSelect label="Room type" value={filters.roomTypeId} onChange={(roomTypeId) => setFilters({ roomTypeId })} options={roomTypes.options} />
        <DateFilter from={filters.from} to={filters.to} onChange={setFilters} presets={LIST_DATE_PRESETS} align="right" />
      </FilterBar>
    </div>
  );

  const empty = filters.status === 'ADMITTED' && !filters.search
    ? <EmptyState icon={BedDouble} title="No patients are admitted" message="Current admissions will appear here." action={can('IPD', 'WRITE') && <Button icon={BedDouble} to="/ipd/admit">Admit patient</Button>} />
    : <EmptyState icon={BedDouble} title="No admissions found" message="No admissions match these filters." action={<Button variant="secondary" onClick={() => setFilters(DEFAULTS)}>Reset filters</Button>} />;

  return (
    <ResourceList
      query={query}
      columns={ipdColumns({ currency: settings?.currencySymbol })}
      toolbar={toolbar}
      empty={empty}
      caption="IPD admissions"
      onRowClick={(row) => navigate(`/ipd/${row.id}`)}
      onPageChange={(page) => setFilters({ page })}
    />
  );
}
