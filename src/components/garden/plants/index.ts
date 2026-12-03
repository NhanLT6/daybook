// Every plant in the picker, in picker order: add or remove a plant here.
import { bocongan } from './bocongan';
import { cachua } from './cachua';
import { cuc } from './cuc';
import { dayenthao } from './dayenthao';
import { duongxi } from './duongxi';
import { hongmon } from './hongmon';
import { lanhodiep } from './lanhodiep';
import { MACO_PLANTS } from './maco/catalog';
import { moison } from './moison';
import { monstera } from './monstera';
import { senvienlua } from './senvienlua';
import { tocien } from './tocien';
import { trauba } from './trauba';

export const CANVAS_PLANTS = {
  trauba,
  cachua,
  duongxi,
  cuc,
  senvienlua,
  lanhodiep,
  hongmon,
  monstera,
  dayenthao,
  moison,
  bocongan,
  tocien,
};

type SpeciesInfo = { name: string; done?: string; flowering?: boolean; drifts?: boolean; trails?: boolean };
const bougainvillea = { name: 'Bougainvillea', done: 'is covered in blooms', flowering: true };
type CanvasPlantKey = keyof typeof CANVAS_PLANTS;
export type PlantKey = CanvasPlantKey | keyof typeof MACO_PLANTS | 'hoagiay';
export const isCanvasPlant = (key: PlantKey): key is CanvasPlantKey =>
  Object.prototype.hasOwnProperty.call(CANVAS_PLANTS, key);

export const PLANTS: Readonly<Record<PlantKey, SpeciesInfo>> = {
  ...CANVAS_PLANTS,
  hoagiay: bougainvillea,
  ...MACO_PLANTS,
};
