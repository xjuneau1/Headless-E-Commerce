export type CategoryNode = {
  entityId: number;
  name: string;
  path?: string;
  children?: CategoryNode[];
};
