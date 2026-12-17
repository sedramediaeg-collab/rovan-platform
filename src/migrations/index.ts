import * as migration_20261217_232116_initial from './20261217_232116_initial';
import * as migration_20261217_232328_relax_localized_required from './20261217_232328_relax_localized_required';

export const migrations = [
  {
    up: migration_20261217_232116_initial.up,
    down: migration_20261217_232116_initial.down,
    name: '20261217_232116_initial',
  },
  {
    up: migration_20261217_232328_relax_localized_required.up,
    down: migration_20261217_232328_relax_localized_required.down,
    name: '20261217_232328_relax_localized_required'
  },
];
