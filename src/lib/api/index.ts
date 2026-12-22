import 'server-only';
import { LISTINGS_SOURCE } from '../config';
import type { SkyHavenApi } from './contract';
import { ifLive } from './errors';
import { httpApi } from './http';
import { mockApi } from './mock';
import { isSampleBooking, isSampleListing, sampleActivity } from './sample-activity';

/**
 * Accounts and every signed-in call go to the real API. Only the public listing reads come from the sample homes,
 * until those endpoints are live (`SKYHAVEN_LISTINGS_SOURCE=api`).
 *
 * While the sample homes are shown, a tenant's saved homes, inspections and rentals of sample homes are a demo kept
 * in a cookie (see `sample-activity`), listed alongside anything real from the API.
 */
const sampleMode: Pick<
  SkyHavenApi,
  | 'searchListings'
  | 'getListing'
  | 'inspectionSlots'
  | 'cities'
  | 'savedListings'
  | 'setSaved'
  | 'requestInspection'
  | 'myInspections'
  | 'createBooking'
  | 'initPayment'
  | 'myBookings'
  | 'getBooking'
  | 'confirmMoveIn'
  | 'openDispute'
  | 'myMaintenance'
  | 'requestMaintenance'
  | 'cancelMaintenance'
> = {
  searchListings: (params) => mockApi.searchListings(params),
  getListing: (slug) => mockApi.getListing(slug),
  inspectionSlots: (listingId) => mockApi.inspectionSlots(listingId),
  cities: () => mockApi.cities(),

  savedListings: async (token) => {
    const [demo, real] = await Promise.all([sampleActivity.savedListings(token), httpApi.savedListings(token)]);
    return [...demo, ...real];
  },
  setSaved: (token, listingId, saved) =>
    isSampleListing(listingId) ? sampleActivity.setSaved(token, listingId, saved) : httpApi.setSaved(token, listingId, saved),
  requestInspection: (token, input) =>
    isSampleListing(input.listingId) ? sampleActivity.requestInspection(token, input) : httpApi.requestInspection(token, input),
  myInspections: async (token) => {
    const [demo, real] = await Promise.all([sampleActivity.myInspections(token), httpApi.myInspections(token)]);
    return [...demo, ...real].sort((a, b) => a.slotAt.localeCompare(b.slotAt));
  },
  createBooking: (token, input) =>
    isSampleListing(input.listingId) ? sampleActivity.createBooking(token, input) : httpApi.createBooking(token, input),
  initPayment: (token, bookingId, key) =>
    isSampleBooking(bookingId) ? sampleActivity.initPayment(token, bookingId) : httpApi.initPayment(token, bookingId, key),
  myBookings: async (token) => {
    const [demo, real] = await Promise.all([sampleActivity.myBookings(token), httpApi.myBookings(token)]);
    return [...demo, ...real].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  getBooking: (token, bookingId) => (isSampleBooking(bookingId) ? sampleActivity.getBooking(token, bookingId) : httpApi.getBooking(token, bookingId)),
  confirmMoveIn: (token, bookingId) =>
    isSampleBooking(bookingId) ? sampleActivity.confirmMoveIn(token, bookingId) : httpApi.confirmMoveIn(token, bookingId),
  openDispute: (token, bookingId, input) =>
    isSampleBooking(bookingId) ? sampleActivity.openDispute(token, bookingId, input) : httpApi.openDispute(token, bookingId, input),
  myMaintenance: async (token) => {
    // The API's maintenance routes may not be deployed yet: the demo still works without them.
    const [demo, real] = await Promise.all([sampleActivity.myMaintenance(token), ifLive(httpApi.myMaintenance(token))]);
    return [...demo, ...(real ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  requestMaintenance: (token, bookingId, input) =>
    isSampleBooking(bookingId) ? sampleActivity.requestMaintenance(token, bookingId, input) : httpApi.requestMaintenance(token, bookingId, input),
  cancelMaintenance: (token, requestId) =>
    isSampleBooking(requestId) ? sampleActivity.cancelMaintenance(token, requestId) : httpApi.cancelMaintenance(token, requestId),
};

export const api: SkyHavenApi = LISTINGS_SOURCE === 'api' ? httpApi : { ...httpApi, ...sampleMode };

export type { SkyHavenApi } from './contract';
export { ApiError, ifLive, isApiError } from './errors';
