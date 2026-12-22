import { getCustomerGeneration } from '@/services/auth/customer-session';

let seed = null;
let saved = null;
export function setProfileSeed(profile) { seed = { generation: getCustomerGeneration(), profile }; }
export function getProfileSeed() { return seed?.generation === getCustomerGeneration() ? seed.profile : null; }
export function clearProfileSeed() { seed = null; }
export function setSavedProfile(profile) { saved = { generation: getCustomerGeneration(), profile }; }
export function takeSavedProfile() {
  const result = saved?.generation === getCustomerGeneration() ? saved.profile : null;
  saved = null;
  return result;
}
export function clearProfileTransfer() { seed = null; saved = null; }
