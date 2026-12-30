import { proRataHoliday } from './calculators.js';
import { proRataTicket } from './pay-tickets.js';
import { mountPayTool } from './pay-ui.js';

mountPayTool(proRataHoliday, proRataTicket);
