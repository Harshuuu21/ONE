import { route } from '../../shared/utils/route.js';
import { searchQuerySchema } from './search.schema.js';
import { SearchService } from './search.service.js';

export const SearchController = {
  search: route((req) => SearchService.search(req.user!.id, searchQuerySchema.parse(req.query).q), 'Search completed'),
};
