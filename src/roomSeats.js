import { CERTIFY } from './config.js';
import { Seats } from './seats.js';

export function createRoomSeats(decks, perRoom) {
  const seats = new Seats(decks.flatMap((deck) => Array.from({ length: perRoom }, (_, index) => ({ deck, index, x: index, z: 0, occupant: null, reservedBy: null, study: true }))));
  const roomOf = (deck) => seats.list.filter((seat) => seat.deck === deck);

  return {
    take(deck, who, now) {
      const seat = roomOf(deck).find((item) => seats.isFreeFor(item, who) && seats.restLeft(item, who, now) <= 0) ?? null;
      if (seat) seats.occupy(seat, who);
      return seat;
    },
    waitLeft(deck, who, now) {
      return Math.min(...roomOf(deck).map((seat) => seats.restLeft(seat, who, now)));
    },
    leave(seat, who) {
      seats.vacate(seat, who);
    },
    turnOver(seat, who, now) {
      seats.rest(seat, who, now + CERTIFY.seatRest);
      seats.vacate(seat, who);
    },
  };
}
