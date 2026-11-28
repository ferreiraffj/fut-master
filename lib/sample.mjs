import { blank } from "./domain.mjs";
export function samples(date) {
  const pairs = [
    [
      "União Futsal",
      "Estrela Norte",
      "Futsal",
      "Copa 13 Loucos",
      "Em andamento",
    ],
    ["Real Aurora", "Atlético Sul", "Futsal", "Copa 13 Loucos", "Encerrado"],
    ["Vila Nova", "Porto Real", "Fut7", "Liga Society", "Agendado"],
    ["Nacional", "Santa Cruz", "Campo", "Copa Municipal", "Agendado"],
  ];
  return pairs.map(([a, b, mode, cup, status], i) => {
    const g = {
      ...blank(date),
      a,
      b,
      mode,
      cup,
      status,
      time: ["14:00", "12:00", "16:00", "17:30"][i],
      venue: [
        "Quadra Central",
        "Quadra Central",
        "Arena Society",
        "Estádio Municipal",
      ][i],
      phase: i < 2 ? "Fase de grupos" : "Semifinal",
      number: String(i + 14),
    };
    for (const side of ["a", "b"])
      g.players.push({
        side,
        name: "Atleta de exemplo",
        shirt: "10",
        role: "Titular",
        captain: true,
        keeper: false,
      });
    if (i < 2)
      g.events = (i === 0 ? ["a", "b", "a", "b", "a"] : ["a", "b", "a"]).map(
        (side, n) => ({
          side,
          type: "Gol",
          period: n < 3 ? "1º tempo" : "2º tempo",
          clock: ["03:20", "06:18", "10:42", "08:36", "13:10"][n],
          shirt: "10",
        }),
      );
    return g;
  });
}
