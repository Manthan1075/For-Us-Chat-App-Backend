import mongoose from "mongoose";
import { Conversation } from "../models/conversation.model.js";
import { User } from "../models/user.model.js";

const games = new Map();
const invites = new Map();
const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const view = (game) => ({ id: game.id, conversationId: game.conversationId, players: game.players, board: game.board, turn: game.turn, winner: game.winner, status: game.status, rematch: game.rematch ? [...game.rematch] : [], reason: game.reason });
const broadcast = (io, game) => game.players.forEach(({ id }) => io.to(`user:${id}`).emit("game:state", view(game)));

export function registerGameEvents(io, socket) {
  const uid = socket.userId;
  socket.on("game:invite", async ({ conversationId } = {}) => {
    if (!mongoose.isValidObjectId(conversationId)) return socket.emit("game:error", "Open a chat before starting a match.");
    const conversation = await Conversation.findOne({ _id: conversationId, isGroup: false, "participants.user": uid }).populate("participants.user", "username profilePhoto");
    if (!conversation || conversation.participants.length !== 2) return socket.emit("game:error", "Tic-Tac-Toe invites work in a one-to-one chat.");
    const peer = conversation.participants.map((p) => p.user).find((p) => String(p._id) !== uid);
    if (!peer) return socket.emit("game:error", "Your chat partner could not be found.");
    if ([...games.values()].some((g) => g.players.some((p) => p.id === uid || p.id === String(peer._id)) && g.status === "playing")) return socket.emit("game:error", "One of these players already has a match in progress.");
    const id = `ttt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const inviter = await User.findById(uid).select("username profilePhoto").lean();
    const inviterSymbol = Math.random() < 0.5 ? "X" : "O";
    const invite = { id, conversationId: String(conversationId), hostId: uid, players: [{ id: uid, username: inviter.username, profilePhoto: inviter.profilePhoto || "", symbol: inviterSymbol }, { id: String(peer._id), username: peer.username, profilePhoto: peer.profilePhoto || "", symbol: inviterSymbol === "X" ? "O" : "X" }], createdAt: Date.now() };
    invites.set(id, invite);
    io.to(`user:${String(peer._id)}`).emit("game:invite-received", { id, conversationId: invite.conversationId, from: inviter.username, players: invite.players });
    socket.emit("game:invite-sent", { id, peer: peer.username });
    setTimeout(() => {
      if (!invites.delete(id)) return;
      invite.players.forEach((p) => io.to(`user:${p.id}`).emit("game:invite-expired", { id }));
    }, 5 * 60 * 1000).unref?.();
  });

  socket.on("game:respond", ({ id, accept } = {}) => {
    const invite = invites.get(id);
    if (!invite || invite.players[1].id !== uid) return;
    invites.delete(id);
    if (!accept) return invite.players.forEach((p) => io.to(`user:${p.id}`).emit("game:invite-declined", { id, username: invite.players[1].username }));
    const game = { id, conversationId: invite.conversationId, players: invite.players, board: Array(9).fill(null), turn: 0, winner: null, status: "playing", rematch: null };
    games.set(id, game);
    broadcast(io, game);
  });

  socket.on("game:move", ({ id, cell } = {}) => {
    const game = games.get(id);
    if (!game || game.status !== "playing") return;
    const player = game.players.findIndex((p) => p.id === uid);
    if (player !== game.turn) return socket.emit("game:error", "It’s not your turn yet.");
    if (!Number.isInteger(cell) || cell < 0 || cell > 8 || game.board[cell]) return;
    game.board[cell] = game.players[player].symbol;
    if (wins.some((line) => line.every((index) => game.board[index] === game.players[player].symbol))) game.winner = uid;
    else if (game.board.every(Boolean)) game.winner = "draw";
    if (game.winner) game.status = "finished";
    else game.turn = (game.turn + 1) % 2;
    broadcast(io, game);
  });

  socket.on("game:resign", ({ id } = {}) => {
    const game = games.get(id);
    if (!game || game.status !== "playing" || !game.players.some((p) => p.id === uid)) return;
    game.winner = game.players.find((p) => p.id !== uid).id;
    game.status = "finished";
    game.reason = "resigned";
    broadcast(io, game);
  });

  socket.on("game:rematch", ({ id, accept } = {}) => {
    const game = games.get(id);
    if (!game || game.status !== "finished" || !game.players.some((p) => p.id === uid)) return;
    if (accept === false) {
      game.rematch = null;
      game.players.forEach((p) => io.to(`user:${p.id}`).emit("game:rematch-declined", { id, username: game.players.find((x) => x.id === uid)?.username }));
      return;
    }
    if (!game.rematch) game.rematch = new Set();
    game.rematch.add(uid);
    game.players.forEach((p) => io.to(`user:${p.id}`).emit("game:rematch-progress", { id, accepted: [...game.rematch] }));
    if (game.rematch.size === 2) {
      game.board = Array(9).fill(null);
      game.players.reverse();
      game.players.forEach((player, index) => { player.symbol = index === 0 ? "X" : "O"; });
      game.turn = 0;
      game.winner = null;
      game.status = "playing";
      game.rematch = null;
      broadcast(io, game);
    }
  });

  socket.on("game:close", ({ id } = {}) => {
    const game = games.get(id);
    if (!game || !game.players.some((p) => p.id === uid)) return;
    games.delete(id);
    game.players.forEach((p) => io.to(`user:${p.id}`).emit("game:closed", { id, by: uid }));
  });
  socket.on("game:resume", () => {
    games.forEach((game) => { if (game.players.some((p) => p.id === uid)) socket.emit("game:state", view(game)); });
    invites.forEach((invite) => { if (invite.players[1].id === uid) socket.emit("game:invite-received", { id: invite.id, conversationId: invite.conversationId, from: invite.players[0].username, players: invite.players }); });
  });
}
