import { BadRequestException, Controller, Get, Post, Param, UseGuards, Body, Logger, Query } from '@nestjs/common';
import { StocksService } from './stocks.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { Public, SignedIn } from '../auth/access-label.guard';

const MAX_PAGE_SIZE = 50;

/** Whole number from a query string. Anything else, including NaN and repeated values, is a 400. */
function wholeNumber(value: unknown, fallback: number, name: string): number {
  if (value === undefined || value === '') return fallback;
  if (typeof value !== 'string' || !/^\d{1,9}$/.test(value)) throw new BadRequestException(`${name} must be a whole number`);
  return Number(value);
}

@Controller('stocks')
export class StocksController {
  private logger = new Logger('StocksController');

  constructor(private stocksService: StocksService) {}

  /**
   * Get all KMI-30 companies with latest prices
   */
  @Get('kmi-30')
  @Public()
  async getKMI30() {
    return this.stocksService.getKMI30Companies();
  }

  /**
   * Get all PSX companies with pagination
   */
  @Get('all/paginated')
  @Public()
  async getAllCompanies(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('search') search?: string,
  ) {
    if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
      throw new BadRequestException('search must be text of up to 100 characters');
    }
    const pageSize = wholeNumber(take, 20, 'take');
    if (pageSize < 1) throw new BadRequestException('take must be at least 1');
    return this.stocksService.getAllCompaniesWithPagination(
      wholeNumber(skip, 0, 'skip'),
      Math.min(pageSize, MAX_PAGE_SIZE),
      search || '',
    );
  }

  /**
   * Get detailed info for a specific stock
   */
  @Get(':symbol')
  @Public()
  async getStock(@Param('symbol') symbol: string) {
    return this.stocksService.getStockDetails(symbol);
  }

  /**
   * Get KMI-30 AI memo for a stock
   */
  @Get(':symbol/memo')
  @SignedIn()
  async getMemo(@Param('symbol') symbol: string) {
    return this.stocksService.getMemoForStock(symbol);
  }

  /**
   * Admin: Fetch and sync all live prices (Path A)
   */
  @Post('sync/live')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ADMIN', 'SUPERADMIN'])
  async syncLivePrices() {
    return this.stocksService.syncLivePrices();
  }

  /**
   * Admin: Fetch and sync historical data (Path B)
   */
  @Post('sync/historical')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ADMIN', 'SUPERADMIN'])
  async syncHistoricalData(@Body() body: { symbols?: string[] }) {
    return this.stocksService.syncHistoricalData(body?.symbols);
  }

  /**
   * Admin: Crawl PSX Header ZIP (Path C)
   */
  @Post('sync/psx-header')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ADMIN', 'SUPERADMIN'])
  async syncPSXHeader() {
    return this.stocksService.syncPSXHeader();
  }

  /**
   * Admin: Run Shariah compliance audit
   */
  @Post('audit/shariah')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ADMIN', 'SUPERADMIN'])
  async auditShariah() {
    return this.stocksService.auditAllShariah();
  }

  /**
   * Get market news and analysis
   */
  @Get('market/news')
  @Public()
  async getMarketNews() {
    return this.stocksService.getMarketNews();
  }

  /**
   * Get IMF macro indicators
   */
  @Get('market/macro')
  @Public()
  async getMacroIndicators() {
    return this.stocksService.getMacroIndicators();
  }

  /**
   * Get non-compliant companies (🔴 Flagged)
   */
  @Get('shariah/summary')
  @SignedIn()
  async getShariaSummary() {
    return this.stocksService.getShariaStatus();
  }

  @Get('shariah/non-compliant')
  @SignedIn()
  async getNonCompliant() {
    return this.stocksService.getNonCompliantCompanies();
  }

  /**
   * Superadmin: View scraper logs
   */
  @Get('admin/logs/scraper')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['SUPERADMIN'])
  async getScraperLogs() {
    return this.stocksService.getScraperLogs();
  }

  /**
   * Admin: View API latency logs
   */
  @Get('admin/logs/latency')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ADMIN', 'SUPERADMIN'])
  async getLatencyLogs() {
    return this.stocksService.getLatencyLogs();
  }
}
