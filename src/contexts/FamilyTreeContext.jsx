import { createContext, useState, useContext, useCallback } from 'react';
import authService from '../services/authService';

const FamilyTreeContext = createContext(null);

export const FamilyTreeProvider = ({ children }) => {
  const [initialSelection] = useState(() => {
    const treeId = localStorage.getItem('currentFamilyTreeId');
    return treeId ? {
      treeId,
      treeName: localStorage.getItem('currentFamilyTreeName'),
      role: authService.getRole(),
      permissions: authService.getPermissions()
    } : { treeId: null, treeName: null, role: null, permissions: [] };
  });
  const [currentTreeId, setCurrentTreeId] = useState(initialSelection.treeId);
  const [currentTreeName, setCurrentTreeName] = useState(initialSelection.treeName);
  const [role, setRole] = useState(initialSelection.role);
  const [permissions, setPermissions] = useState(initialSelection.permissions);

  const selectTree = async (treeId, treeName) => {
    const data = await authService.selectTree(treeId, treeName);
    setCurrentTreeId(treeId);
    if (treeName) setCurrentTreeName(treeName);
    setRole(data.role);
    setPermissions(data.permissions);
    return data;
  };

  const hasPermission = (permissionCode) => {
    return permissions.includes(permissionCode);
  };

  const updateCurrentTreeName = (name) => {
    setCurrentTreeName(name);
    localStorage.setItem('currentFamilyTreeName', name);
  };

  const clearSelectedTree = useCallback(() => {
    localStorage.removeItem('currentFamilyTreeId');
    localStorage.removeItem('currentFamilyTreeName');
    localStorage.removeItem('role');
    localStorage.removeItem('permissions');
    setCurrentTreeId(null);
    setCurrentTreeName(null);
    setRole(null);
    setPermissions([]);
  }, []);

  const value = {
    currentTreeId,
    currentTreeName,
    role,
    permissions,
    selectTree,
    hasPermission,
    updateCurrentTreeName,
    clearSelectedTree
  };

  return (
    <FamilyTreeContext.Provider value={value}>
      {children}
    </FamilyTreeContext.Provider>
  );
};

export const useFamilyTree = () => useContext(FamilyTreeContext);