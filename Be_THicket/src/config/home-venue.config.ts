import { MatchExceptions } from '../common/exceptions/matches.exceptions';

export function homeVenue() {
  const homeTeamId = process.env.THICKET_HOME_TEAM_ID?.trim().toLowerCase();
  const stadiumId = process.env.THICKET_HOME_STADIUM_ID?.trim().toLowerCase();
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
  if (!homeTeamId || !stadiumId || !uuid.test(homeTeamId) || !uuid.test(stadiumId)) {
    throw MatchExceptions.homeVenueUnavailable();
  }
  return { homeTeamId, stadiumId };
}

export function isHomeFixture(fixture: { homeTeamId: string; stadiumId: string }) {
  const configured = homeVenue();
  return fixture.homeTeamId.toLowerCase() === configured.homeTeamId && fixture.stadiumId.toLowerCase() === configured.stadiumId;
}
