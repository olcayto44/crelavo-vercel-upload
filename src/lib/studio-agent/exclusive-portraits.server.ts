import "server-only";
// Allowlisted Crelavo-owned fictional adult marketing portraits only. No customer references or model weights.
export const exclusivePortraits: Readonly<Record<string,{path:string;sha256:string;bytes:number;mime:"image/jpeg"|"image/png"}>> = {
  "aaliyah": {
    "path": "crelavo-exclusive/aaliyah/v1/anchor-1dc58f460eaa586848078934a63d9b10ce789de3f83d5cb9156ddefe1d15d93e.jpg",
    "sha256": "1dc58f460eaa586848078934a63d9b10ce789de3f83d5cb9156ddefe1d15d93e",
    "bytes": 540688,
    "mime": "image/jpeg"
  },
  "amara": {
    "path": "crelavo-exclusive/amara/v1/anchor-1ba5d453509d9dc3100a179adb1babb02f17481451bb1c5da119a81ad5dc5bc6.jpg",
    "sha256": "1ba5d453509d9dc3100a179adb1babb02f17481451bb1c5da119a81ad5dc5bc6",
    "bytes": 585676,
    "mime": "image/jpeg"
  },
  "ananya": {
    "path": "crelavo-exclusive/ananya/v1/anchor-a563277038b715dd596ae3860ddc86a05757d3e805d53473d5290589156e203b.jpg",
    "sha256": "a563277038b715dd596ae3860ddc86a05757d3e805d53473d5290589156e203b",
    "bytes": 588559,
    "mime": "image/jpeg"
  },
  "camila": {
    "path": "crelavo-exclusive/camila/v1/anchor-1edcf6436906d8387825697d536928e5337fd0bb5174e7da7f88c3e0864c27f4.jpg",
    "sha256": "1edcf6436906d8387825697d536928e5337fd0bb5174e7da7f88c3e0864c27f4",
    "bytes": 624322,
    "mime": "image/jpeg"
  },
  "camille": {
    "path": "crelavo-exclusive/camille/v1/anchor-9ee9e9689160b881d23ecaaa9e9fedc9cf04a0d03d64c99640653700d3ecd0e8.jpg",
    "sha256": "9ee9e9689160b881d23ecaaa9e9fedc9cf04a0d03d64c99640653700d3ecd0e8",
    "bytes": 566239,
    "mime": "image/jpeg"
  },
  "diego": {
    "path": "crelavo-exclusive/diego/v1/anchor-b193778c6affb36d45355deae9faf5435e5078671cd90d5ffe69583dcc34885a.jpg",
    "sha256": "b193778c6affb36d45355deae9faf5435e5078671cd90d5ffe69583dcc34885a",
    "bytes": 627162,
    "mime": "image/jpeg"
  },
  "elina": {
    "path": "crelavo-exclusive/elina/v1/anchor-63a15b095f83a10c15ffe372df2e66ebd5d76060810980abe9eb9df514c83eac.jpg",
    "sha256": "63a15b095f83a10c15ffe372df2e66ebd5d76060810980abe9eb9df514c83eac",
    "bytes": 659841,
    "mime": "image/jpeg"
  },
  "ethan": {
    "path": "crelavo-exclusive/ethan/v1/anchor-6a7eaa4acc5c55595f0b1dfc6d27512ef19d16128c096ad10312c859b0962edb.jpg",
    "sha256": "6a7eaa4acc5c55595f0b1dfc6d27512ef19d16128c096ad10312c859b0962edb",
    "bytes": 600925,
    "mime": "image/jpeg"
  },
  "helena": {
    "path": "crelavo-exclusive/helena/v1/anchor-3bf4d186bbfb67e6a55da459404b69dc0928837dec78af1e6ddce9b009055d11.jpg",
    "sha256": "3bf4d186bbfb67e6a55da459404b69dc0928837dec78af1e6ddce9b009055d11",
    "bytes": 632588,
    "mime": "image/jpeg"
  },
  "kenji": {
    "path": "crelavo-exclusive/kenji/v1/anchor-5f731dfb9eb4825385c7bcd1ab5139c6a3e1ea668c77b08e7b8845ed7f7b1c03.jpg",
    "sha256": "5f731dfb9eb4825385c7bcd1ab5139c6a3e1ea668c77b08e7b8845ed7f7b1c03",
    "bytes": 580215,
    "mime": "image/jpeg"
  },
  "kwame": {
    "path": "crelavo-exclusive/kwame/v1/anchor-882c9ecbfcba6094534c1beaf495a4219567a7b124fd8fd56cd3ab2e74ec8e6c.jpg",
    "sha256": "882c9ecbfcba6094534c1beaf495a4219567a7b124fd8fd56cd3ab2e74ec8e6c",
    "bytes": 580360,
    "mime": "image/jpeg"
  },
  "luka": {
    "path": "crelavo-exclusive/luka/v1/anchor-90ab5371fc954948ce8f8bfed0a47e3fb07de21e49d50da5dd91b2bd77b5af80.jpg",
    "sha256": "90ab5371fc954948ce8f8bfed0a47e3fb07de21e49d50da5dd91b2bd77b5af80",
    "bytes": 582619,
    "mime": "image/jpeg"
  },
  "marcus": {
    "path": "crelavo-exclusive/marcus/v1/anchor-d50085b4ae424f9f2f598949a9203de0ca3446faf97612fa7863f0bda7b87fac.jpg",
    "sha256": "d50085b4ae424f9f2f598949a9203de0ca3446faf97612fa7863f0bda7b87fac",
    "bytes": 612674,
    "mime": "image/jpeg"
  },
  "matteo": {
    "path": "crelavo-exclusive/matteo/v1/anchor-46fc6a6848d8e957a553f80a4127d13d3a115c63f530be53abc439a62adc40fd.jpg",
    "sha256": "46fc6a6848d8e957a553f80a4127d13d3a115c63f530be53abc439a62adc40fd",
    "bytes": 630439,
    "mime": "image/jpeg"
  },
  "min-jun": {
    "path": "crelavo-exclusive/min-jun/v1/anchor-0cd4a6c8766a79858d02b783fd6917e14e890257a64946460a90ac9eead01ab9.jpg",
    "sha256": "0cd4a6c8766a79858d02b783fd6917e14e890257a64946460a90ac9eead01ab9",
    "bytes": 533889,
    "mime": "image/jpeg"
  },
  "noor": {
    "path": "crelavo-exclusive/noor/v1/anchor-d04e8f082b87f16ca649a7dec5664eeebba3f8c95684aa76f50a55c6591bad92.jpg",
    "sha256": "d04e8f082b87f16ca649a7dec5664eeebba3f8c95684aa76f50a55c6591bad92",
    "bytes": 598302,
    "mime": "image/jpeg"
  },
  "rafael": {
    "path": "crelavo-exclusive/rafael/v1/anchor-6beb05ef18c292cf764d6e225aa97ef1bbb1b9d695e66a5afd68d0d1b8650ef1.jpg",
    "sha256": "6beb05ef18c292cf764d6e225aa97ef1bbb1b9d695e66a5afd68d0d1b8650ef1",
    "bytes": 630582,
    "mime": "image/jpeg"
  },
  "sofia": {
    "path": "crelavo-exclusive/sofia/v1/portraits/0-db413ac4bf4930e212811342f79e798e64874cc7104b790c165eef09eeb22e59.png",
    "sha256": "db413ac4bf4930e212811342f79e798e64874cc7104b790c165eef09eeb22e59",
    "bytes": 1212433,
    "mime": "image/png"
  },
  "yuna": {
    "path": "crelavo-exclusive/yuna/v1/anchor-226fa55a4a03a724219c05704b346c803a1e04ac84ad37fb84d246e1f96119ab.jpg",
    "sha256": "226fa55a4a03a724219c05704b346c803a1e04ac84ad37fb84d246e1f96119ab",
    "bytes": 526297,
    "mime": "image/jpeg"
  },
  "zayd": {
    "path": "crelavo-exclusive/zayd/v1/anchor-94446d898b5330a5425a587335134098c211260889eaf3230d4b7a61974f6a65.jpg",
    "sha256": "94446d898b5330a5425a587335134098c211260889eaf3230d4b7a61974f6a65",
    "bytes": 520130,
    "mime": "image/jpeg"
  }
};
