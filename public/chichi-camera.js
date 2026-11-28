import * as THREE from "three";

export function createChichiCamera(
  camera,
  head,
  { reduced = false, onChange = () => {}, getViewLift = () => 0, getViewProfile = () => null, resolveEye = () => {} } = {},
) {
  const face = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    normalEye = new THREE.Vector3(),
    normalLook = new THREE.Vector3(),
    fromEye = new THREE.Vector3(),
    fromLook = new THREE.Vector3(),
    lastLook = new THREE.Vector3(),
    lastSafeEye = new THREE.Vector3(),
    rotation = new THREE.Quaternion(),
    desiredRotation = new THREE.Quaternion(),
    offset = new THREE.Vector3(),
    scale = new THREE.Vector3();
  let enabled = false,
    transition = 1,
    zoom = 1, viewLift = 0, safeView = false;
  function setEnabled(value, look) {
    if (enabled === value) return enabled;
    fromEye.copy(camera.position);
    fromLook.copy(enabled ? lastLook : look);
    head.updateWorldMatrix(true, false);
    head.getWorldQuaternion(rotation);
    enabled = value;safeView=false;
    transition = reduced ? 1 : 0;
    onChange(enabled);
    return enabled;
  }
  return {
    get enabled() {
      return enabled;
    },
    setEnabled,
    // A portal changes the coordinate frame, not the follow mode. Preserve
    // the current blend/zoom and translate every cached world-space point so
    // an unfinished transition or occlusion fallback cannot revisit the origin.
    rebase(delta, look) {
      for (const point of [face, eye, normalEye, normalLook, fromEye, fromLook, lastLook, lastSafeEye]) point.add(delta);
      camera.position.add(delta);
      look.add(delta);
      camera.updateMatrixWorld();
    },
    setTarget(nextHead, look) {
      if (head === nextHead) return;
      fromEye.copy(camera.position);
      fromLook.copy(enabled ? lastLook : look);
      head = nextHead;safeView=false;
      head.updateWorldMatrix(true, false);
      head.getWorldQuaternion(rotation);
      transition = reduced ? 1 : 0;
      zoom = 1;
      if (enabled) onChange(true);
    },
    zoom(delta) {
      zoom = THREE.MathUtils.clamp(zoom + delta, 0.85, 1.65);
    },
    facePoint(target) {
      head.updateWorldMatrix(true, false);
      return head.localToWorld(target.set(0, 0.035, 0.18));
    },
    update(dt, look) {
      if (!enabled && transition === 1) return false;
      normalEye.copy(camera.position);
      normalLook.copy(look);
      transition = Math.min(1, transition + dt / 0.65);
      const blend = transition * transition * (3 - 2 * transition);
      if (enabled) {
        this.facePoint(face);
        head.getWorldQuaternion(desiredRotation);
        const followBlend = reduced ? 1 : 1 - Math.exp(-dt * 9);
        rotation.slerp(desiredRotation, followBlend);
        viewLift += (THREE.MathUtils.clamp(getViewLift(),0,2)-viewLift)*(reduced ? 1 : 1-Math.exp(-dt*5));
        head.getWorldScale(scale);
        const faceScale = Math.max(scale.x, scale.y, scale.z),profile=getViewProfile();
        if(profile)face.y-=profile.targetDrop*faceScale;
        const distance =
          Math.max(
            2.5,
            1.45 /
              (2 *
                Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
                Math.min(1, camera.aspect)),
          ) *
          faceScale *
          zoom * (profile?.distanceScale||1);
        if(profile){
          offset.set(.13,0,1).applyQuaternion(rotation);offset.y=0;offset.normalize();
          eye.copy(face).addScaledVector(offset,distance);eye.y=face.y+distance*Math.tan(profile.downAngle);
        }else{
          offset.set(0.13, 0.06 + viewLift, 1).normalize().applyQuaternion(rotation);
          eye.copy(face).addScaledVector(offset, distance);
        }
        if(profile&&resolveEye(eye,face)===false){
          // Keep the last free position while a guest is briefly occluded;
          // never jump to a ceiling view or push the eye through a wall.
          camera.position.copy(safeView?lastSafeEye:fromEye);lastLook.copy(face);camera.lookAt(lastLook);return true;
        }
        lastSafeEye.copy(eye);safeView=true;
        camera.position.lerpVectors(fromEye, eye, blend);
        lastLook.lerpVectors(fromLook, face, blend);
      } else {
        camera.position.lerpVectors(fromEye, normalEye, blend);
        lastLook.lerpVectors(fromLook, normalLook, blend);
      }
      camera.lookAt(lastLook);
      return true;
    },
  };
}
