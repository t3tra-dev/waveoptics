#version 300 es

in vec2 v_texCoord;
uniform float u_wavelength;
uniform float u_sourceDistance;
uniform float u_apertureSize;
uniform int u_resolution;
out vec4 fragColor;

void main() {
  // アパーチャ平面の物理座標
  vec2 aperture_coord = (v_texCoord - 0.5) * u_apertureSize;
  float x = aperture_coord.x;
  float y = aperture_coord.y;
  float z = u_sourceDistance; // 光源からアパーチャまでの距離
  
  // 光源からアパーチャ平面上の点までの距離
  float r = sqrt(x*x + y*y + z*z);
  
  // 波数
  float k = TWO_PI / u_wavelength;
  
  // 球面波の完全な位相 φ = k*r
  float phase = k * r;
  
  // 球面波の振幅 A ∝ 1/r
  // 基準距離での正規化 (アパーチャ中心での振幅を1に)
  float amplitude = z / r;
  
  // 数値安定性のための制限
  amplitude = clamp(amplitude, 0.01, 5.0);
  
  // 位相ラッピング (数値安定性)
  phase = mod(phase, TWO_PI);
  
  // 複素振幅 U = A * exp(i*φ)
  vec2 complex_amplitude = cpolar(amplitude, phase);
  
  fragColor = vec4(complex_amplitude.x, complex_amplitude.y, 0.0, 1.0);
}
