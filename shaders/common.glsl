// 精度指定
precision highp float;

// 複素数演算ユーティリティ関数
vec2 cmul(vec2 a, vec2 b) {
  return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

vec2 cdiv(vec2 a, vec2 b) {
  float denom = b.x * b.x + b.y * b.y;
  return vec2((a.x * b.x + a.y * b.y) / denom, (a.y * b.x - a.x * b.y) / denom);
}

float cabs(vec2 z) {
  return sqrt(z.x * z.x + z.y * z.y);
}

vec2 cexp(vec2 z) {
  float r = exp(z.x);
  return vec2(r * cos(z.y), r * sin(z.y));
}

vec2 cpolar(float r, float theta) {
  return vec2(r * cos(theta), r * sin(theta));
}

// 物理定数
const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;
