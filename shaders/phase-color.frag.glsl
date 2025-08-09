#version 300 es
precision highp float;

in vec2 v_texCoord;
uniform sampler2D u_realPart;
uniform sampler2D u_imagPart;
uniform float u_scale;
out vec4 fragColor;

// HSV→RGB変換
vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  float real = texture(u_realPart, v_texCoord).r;
  float imag = texture(u_imagPart, v_texCoord).r;
  
  float amplitude = sqrt(real * real + imag * imag) * u_scale;
  float phase = atan(imag, real);
  
  // 位相を色相に、振幅を明度にマッピング
  float hue = (phase + 3.14159) / (2.0 * 3.14159); // 0-1範囲
  vec3 color = hsv2rgb(vec3(hue, 1.0, amplitude));
  
  fragColor = vec4(color, 1.0);
}
