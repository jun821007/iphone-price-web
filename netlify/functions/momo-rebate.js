const { shortcutText, parseMomoPrice, taipeiToday } = require("../../rebate.js");
const rules = require("../../rebate-rules.json");

function reply(statusCode, body) {
  return {
    statusCode,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache",
    },
    body,
  };
}

function readAmount(value) {
  return Math.round(Number(String(value || "").replace(/,/g, "")) || 0);
}

async function priceFromUrl(url) {
  const response = await fetch(url, {
    redirect: "follow",
    headers: {
      "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      accept: "text/html,application/xhtml+xml",
    },
  });
  if (!response.ok) return 0;
  return parseMomoPrice(await response.text());
}

exports.handler = async (event) => {
  const query = event.queryStringParameters || {};
  let amount = readAmount(query.amount);
  if (!amount && query.url) {
    try {
      amount = await priceFromUrl(query.url);
    } catch (error) {
      amount = 0;
    }
  }
  if (!amount && query.text) amount = parseMomoPrice(query.text);
  if (!amount || amount < 100) return reply(200, "NEED_PRICE");
  return reply(200, shortcutText(amount, rules, taipeiToday()));
};
